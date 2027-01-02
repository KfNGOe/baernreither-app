//precomputing script for annoNote.rq to build annoNote ttl files (data/ttl/anno/anno_web/annoNote.ttl)
const { groupBy } = require("core-js/actual/array/group-by") ;
const fs = require('fs') ;

const prefInstance = "kfngoei:" ;
const prefOntology = "kfngoeo:" ;

const LF = "\n" ;
const TAB = "\t" ;
const DOT = " ." ;
const SEMICOLON = " ;" ;
const SPACE = " " ;
const QUOT = '"' ;

const prefix = '@prefix kfngoeo: <https://github.com/KfNGOe/kfngoeo#> .' + LF 
               + '@prefix kfngoei: <https://github.com/KfNGOe/kfngoei/> .' + LF               
               + '@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .' + LF               
            ;

var ttl = prefix + LF ;

function posStr2Nr(posStr, title_short) {
    let pos_tmp = posStr.substring(title_short.length + 1) ;   
    return +pos_tmp ;
 }
 function posNr2Str(posNr, title_short) {
   let pos_tmp = title_short + '_' + posNr.toString() ;   
   return pos_tmp ;
}

//read json all directory
let jsonFiles = fs.readdirSync('data/json/text/all/') ;
//iterate over *all files
jsonFiles.forEach((file) => {
   //skip non-json files (e.g. .gitkeep)
   if (!file.endsWith('.json')) return ;
   //get title_short
   title_short = file.replace('_all.json','') ;
   //read all text json files
   let fileNamePath = 'data/json/text/all/' + file ;   
   let json_in = fs.readFileSync(fileNamePath, 'utf8') ;
   console.log('json data read: ', json_in.length, ' bytes') ;
   let jsonJs_in_all = JSON.parse(json_in) ;
   
   //get only text items
   //group by Text
   groupedByText_text = jsonJs_in_all.results.bindings.groupBy( item => {
      return item.type.value === 'https://github.com/KfNGOe/kfngoeo#Text' ;      
   }) ;
   //group Text by pos
   groupedByPos_text = groupedByText_text['true'].groupBy( item => {
      return item.pos.value ;
   }) ;
   
   //get only note items
   //group by note
   groupedByNote = jsonJs_in_all.results.bindings.groupBy( item => {
      return item.name && item.name.value === 'http://www.tei-c.org/ns/1.0/note' ;
   }) ;
   //check if groupedByNote has notes
   if (groupedByNote['true'] !== undefined) {
        //group notes by xmlId
        groupedByXmlId_attr_note = groupedByNote['true'].groupBy( item => {
            //return only note items with xml:id attribute
            return item.attr && item.attr.value === 'xml:id' ;        
        }) ;
        groupedByXmlId_note = groupedByXmlId_attr_note['true'].groupBy( item => {
            //return xml:id value
            return item.val.value ;
        }) ;
        //iterate over notes
        Object.keys(groupedByXmlId_note).forEach((key) => {
            //get id
            let id = groupedByXmlId_note[key][0].id.value ;            
            //separate uuid from id
            let uuid = id.substring(id.lastIndexOf('/') + 1) ;
            //create resourceIri
            let resourceIri = prefInstance + uuid ;
            //console.log('resourceIri: ', resourceIri) ;       

            //check if element has starttag and endtag
            if (groupedByXmlId_note[key].length === 2) {
            //check starttag and endtag
            if (groupedByXmlId_note[key][0].type.value === 'https://github.com/KfNGOe/kfngoeo#StartTag') {
                if (groupedByXmlId_note[key][1].type.value === 'https://github.com/KfNGOe/kfngoeo#EndTag') {
                    //get pos of starttag
                    let pos_start = groupedByXmlId_note[key][0].pos.value ;
                    //get pos of endtag
                    let pos_end = groupedByXmlId_note[key][1].pos.value ;
                    //get integer value of pos_start
                    let pos_start_nr = posStr2Nr(pos_start, title_short) ;
                    //get integer value of pos_end
                    let pos_end_nr = posStr2Nr(pos_end, title_short) ;
                    //increment start pos by 1 until end pos
                    pos_start_nr++ ;                    
                    //iterate over all pos from start to end
                    for (let i = pos_start_nr; i <= pos_end_nr; i++) {
                        let pos_str = posNr2Str(i, title_short) ;
                        //check if pos exists in groupedByPos_text
                        if (groupedByPos_text[pos_str] !== undefined) {                        
                            let pos_textNote = pos_str ;
                            //console.log('pos_textNote: ', pos_textNote) ;
                            //create ttl_tmp                            
                            let ttl_tmp = '' ;
                            ttl_tmp = resourceIri + LF ;
                            ttl_tmp = ttl_tmp + TAB + 'a' + SPACE + prefOntology + 'TextNote' + SEMICOLON + LF ;
                            ttl_tmp = ttl_tmp + TAB + prefOntology + 'elementPos_text' + SPACE + QUOT + pos_textNote + QUOT + '^^xsd:string' + SEMICOLON + LF ;
                            ttl_tmp = ttl_tmp + DOT + LF ;
                            //add ttl_tmp to ttl
                            ttl = ttl + ttl_tmp + LF ;                            
                        } ;                  
                    } //end for loop                    
                } else {
                    console.log('element: ', key, ' has no endtag: ', groupedByXmlId_note[key][1]) ;
                    return ; // skip this key
                }
            } else {
                console.log('element: ', key, ' has no starttag: ', groupedByXmlId_note[key][0]) ;
                return ; // skip this key
            }
            } else {
            console.log('element: ', key, ' has no starttag and endtag: ', groupedByXmlId_note[key]) ;
            return ; // skip this key
            }
        }) ;        
   } else {
       console.log('no notes found in: ', title_short) ;
       return ; // skip this file
   }     
}) ;
//write ttl to file
let filepath_out = 'data/ttl/anno/anno_web/annoNote_tmp.ttl'
fs.writeFileSync(filepath_out, ttl) ;
console.log('ttl file written: ', filepath_out) ;
console.log('ttl data written: ', ttl.length, ' bytes') ;