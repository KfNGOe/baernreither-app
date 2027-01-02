// Importing the jsdom module
const jsdom = require("jsdom") ;
const { JSDOM } = jsdom ;
const fs = require('fs') ;
const { groupBy } = require('core-js/actual/array/group-by') ;
const { exit } = require("process") ;

var fullText = '' ;

// Creating a window with a document
const dom = new JSDOM(`
<!DOCTYPE html>
<body></body>
`);

//build template for full text item
let text_full_temp = {
    "head" : {
      "vars" : [ "id", "type", "cont", "pos" ]
    },
    "results" : {
        "bindings" : []
    }
 }

// Importing the jquery and providing it with the window
const jquery = require("jquery")(dom.window);

const filepath_in_json=process.env.filepath_in_json ;
const filepath_out_txt=process.env.filepath_out_txt ;

function posStr2Nr(posStr, docTitle) {
    let pos_tmp = posStr.substring(docTitle.length + 1) ;
    return +pos_tmp ;
 }

//read anno text full json file
let json_annoFull = fs.readFileSync('./data/json/anno/anno_web/annoTextFull.json', 'utf8') ;
let jsonJs_annoFull = JSON.parse(json_annoFull) ;
let groupedBySource_annoFull = jsonJs_annoFull.results.bindings.groupBy( item => {
   return item.source_target.value ;
} ) ;

//read anno insertion json files and combine
let json_annoInsertion = fs.readFileSync('./data/json/anno/anno_web/annoInsertion.json', 'utf8') ;
let jsonJs_annoInsertion = JSON.parse(json_annoInsertion) ;
let json_annoInsert = fs.readFileSync('./data/json/anno/anno_web/annoInsert.json', 'utf8') ;
let jsonJs_annoInsert = JSON.parse(json_annoInsert) ;
let allInsertionAnnos = jsonJs_annoInsertion.results.bindings.concat(jsonJs_annoInsert.results.bindings) ;

//read json all directory
let jsonFiles = fs.readdirSync('data/json/text/all/') ;

// Pass 1: build filtered text_full for all documents
let allTextFull = {} ;

jsonFiles.forEach((file) => {
   //skip non-json files (e.g. .gitkeep)
   if (!file.endsWith('.json')) return ;
   //get title_short
   let title_short = file.replace('_all.json','') ;
   //init text full
   let text_full = JSON.parse(JSON.stringify(text_full_temp)) ;
   //read all text json files
   let fileNamePath = 'data/json/text/all/' + file ;
   let json_in = fs.readFileSync(fileNamePath, 'utf8') ;
   console.log('json data read: ', json_in.length, ' bytes') ;
   let jsonJs_in_all = JSON.parse(json_in) ;
   //get only text items
   //group by Text
   let groupedByText_text = jsonJs_in_all.results.bindings.groupBy( item => {
      return item.type.value === 'https://github.com/KfNGOe/kfngoeo#Text' ;
   }) ;
   //group Text by pos
   let groupedByPos_text = groupedByText_text['true'].groupBy( item => {
      return item.pos.value ;
   }) ;
   let item_hit = {} ;
   let item_text_pos = '' ;
   if(jsonJs_in_all.results.bindings.find((item, index) => {
      item_hit = item ;
      return item.type.value === 'https://github.com/KfNGOe/kfngoeo#StartTag'
      && item.name.value === 'http://www.tei-c.org/ns/1.0/text'}) !== undefined) {
         item_text_pos = item_hit.pos.value ;
   } else {
      console.log('no text tag found in: ', title_short) ;
   }
   //iterate over pos
   Object.keys(groupedByPos_text).forEach((key) => {
      let hit_flag = false ;
      let item_hit = {} ;
      //check if key in anno full text
      if (groupedBySource_annoFull[title_short] !== undefined) {
         if (groupedBySource_annoFull[title_short].find((item, index) => {
            item_hit = item ;
            return (+item.start_target.value < posStr2Nr(key, title_short)) && (posStr2Nr(key, title_short) < +item.end_target.value)
         }) === undefined) {
            //check if key greater then text tag
            if (posStr2Nr(key, title_short) < posStr2Nr(item_text_pos, title_short)) {
               hit_flag = true ;
            }
         } else {
            hit_flag = true ;
         }
      }
      //check hit_flag
      if (hit_flag === false) {
         text_full.results.bindings.push(groupedByPos_text[key][0]) ;
      }
   }) ;

   allTextFull[title_short] = text_full ;
}) ;

// Pass 2: apply insertions from annoInsertion + annoInsert
allInsertionAnnos.forEach((anno) => {
   let src = anno.source_target.value ;
   let dst = anno.source_body.value ;
   let startTarget = +anno.start_target.value ;
   let endTarget = +anno.end_target.value ;
   let startBody = +anno.start_body.value ;

   if (allTextFull[src] === undefined || allTextFull[dst] === undefined) {
      console.log('source or body document not found for insertion anno: ', anno.id.value) ;
      return ;
   }

   //collect nodes from source_target in range (start_target, end_target) exclusive
   let collected = allTextFull[src].results.bindings.filter(item => {
      let posNr = posStr2Nr(item.pos.value, src) ;
      return posNr > startTarget && posNr < endTarget ;
   }) ;

   //remove collected nodes from source_target bindings
   allTextFull[src].results.bindings = allTextFull[src].results.bindings.filter(item => {
      let posNr = posStr2Nr(item.pos.value, src) ;
      return !(posNr > startTarget && posNr < endTarget) ;
   }) ;

   //find insertion index in source_body: first binding with pos > startBody
   let dstBindings = allTextFull[dst].results.bindings ;
   let insertIdx = dstBindings.findIndex(item => {
      return posStr2Nr(item.pos.value, dst) > startBody ;
   }) ;
   if (insertIdx === -1) {
      insertIdx = dstBindings.length ;
   }

   //insert collected nodes at insertion index
   dstBindings.splice(insertIdx, 0, ...collected) ;
   console.log('inserted ', collected.length, ' nodes from ', src, ' [', startTarget, ',', endTarget, '] at pos ', startBody, ' in ', dst) ;
}) ;

// Pass 3: write full text files
Object.keys(allTextFull).forEach((title_short) => {
   let text_full = allTextFull[title_short] ;
   let fileName = title_short + '_full' ;
   let fileNamePath = 'data/json/text/full/' + fileName + '.json' ;
   let text_full_str = JSON.stringify(text_full) ;
   fs.writeFileSync(fileNamePath, text_full_str, 'utf8') ;
   console.log('json data written: ', text_full_str.length, ' bytes') ;
}) ;
