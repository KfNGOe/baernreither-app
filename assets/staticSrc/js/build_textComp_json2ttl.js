//precomputing script for annoTextComp.rq
//reads data/json/text/all/*.json and computes for each tei:app the nearest
//preceding tei:anchor position, then writes annoTextComp_tmp.ttl
const { groupBy } = require("core-js/actual/array/group-by") ;
const fs = require('fs') ;
const crypto = require('crypto') ;

const prefInstance = "kfngoei:" ;
const prefOntology = "kfngoeo:" ;

const LF = "\n" ;
const TAB = "\t" ;
const DOT = " ." ;
const SEMICOLON = " ;" ;
const SPACE = " " ;
const QUOT = '"' ;

const TEI_APP      = 'http://www.tei-c.org/ns/1.0/app' ;
const TEI_ANCHOR   = 'http://www.tei-c.org/ns/1.0/anchor' ;
const TEI_ADD_SPAN = 'http://www.tei-c.org/ns/1.0/addSpan' ;
const KFN_START    = 'https://github.com/KfNGOe/kfngoeo#StartTag' ;
const KFN_END      = 'https://github.com/KfNGOe/kfngoeo#EndTag' ;

const prefix = '@prefix kfngoeo: <https://github.com/KfNGOe/kfngoeo#> .' + LF
             + '@prefix kfngoei: <https://github.com/KfNGOe/kfngoei/> .' + LF
             + '@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .' + LF
             + '@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .' + LF
             ;

var ttl = prefix + LF ;

function posStr2Nr(posStr, title_short) {
   let pos_tmp = posStr.substring(title_short.length + 1) ;
   return parseInt(pos_tmp) ;
}

//read json all directory
let jsonFiles = fs.readdirSync('data/json/text/all/') ;

jsonFiles.forEach((file) => {
   //skip non-json files (e.g. .gitkeep)
   if (!file.endsWith('.json')) return ;
   //get title_short
   let title_short = file.replace('_all.json', '') ;
   let fileNamePath = 'data/json/text/all/' + file ;
   let json_in = fs.readFileSync(fileNamePath, 'utf8') ;
   console.log('json data read: ', json_in.length, ' bytes') ;
   let bindings = JSON.parse(json_in).results.bindings ;

   // --- collect unique anchor positions within this document ---
   let anchorNrs = [...new Set(
      bindings
         .filter(item => item.name && item.name.value === TEI_ANCHOR
                      && item.type && item.type.value === KFN_START)
         .map(item => posStr2Nr(item.pos.value, title_short))
         .filter(n => !isNaN(n))
   )] ;

   if (anchorNrs.length === 0) {
      console.log('no anchors found in: ', title_short) ;
      return ;
   }

   // --- build map: anchor xml:id -> position (for addSpan lookup) ---
   let anchorXmlIdToPos = {} ;
   bindings
      .filter(item => item.name && item.name.value === TEI_ANCHOR
                   && item.type && item.type.value === KFN_START
                   && item.attr && item.attr.value === 'xml:id')
      .forEach(item => {
         anchorXmlIdToPos[item.val.value] = posStr2Nr(item.pos.value, title_short) ;
      }) ;

   // --- build set of bad anchor positions to skip ---

   let badAnchorPositions = new Set() ;

   // Type 1: anchors belonging to addSpan elements
   // addSpan references its closing anchor via spanTo="#xml:id"
   bindings
      .filter(item => item.name && item.name.value === TEI_ADD_SPAN
                   && item.type && item.type.value === KFN_START
                   && item.attr && item.attr.value === 'spanTo')
      .forEach(item => {
         let anchorXmlId = item.val.value.replace(/^#/, '') ;
         let anchorPos = anchorXmlIdToPos[anchorXmlId] ;
         if (anchorPos !== undefined) {
            badAnchorPositions.add(anchorPos) ;
         }
      }) ;

   // Type 2: anchors belonging to insertion/insert app elements
   // such anchors are at position = insertion_app_pos - 1
   bindings
      .filter(item => item.name && item.name.value === TEI_APP
                   && item.type && item.type.value === KFN_START
                   && item.attr && item.attr.value === 'type'
                   && (item.val.value === 'insertion' || item.val.value === 'insert'))
      .forEach(item => {
         let insertPos = posStr2Nr(item.pos.value, title_short) ;
         badAnchorPositions.add(insertPos - 1) ;
      }) ;

   // --- collect app items ---
   let appItems = bindings.filter(item =>
      item.name && item.name.value === TEI_APP
   ) ;

   if (appItems.length === 0) {
      console.log('no app elements found in: ', title_short) ;
      return ;
   }

   //group app items by xml:id attribute value to match start/end tag pairs
   let appXmlIdItems = appItems.filter(item =>
      item.attr && item.attr.value === 'xml:id'
   ) ;
   let groupedByXmlId = appXmlIdItems.groupBy(item => item.val.value) ;

   Object.keys(groupedByXmlId).forEach((xmlid) => {
      let items = groupedByXmlId[xmlid] ;
      let startItem = items.find(i => i.type.value === KFN_START) ;
      let endItem   = items.find(i => i.type.value === KFN_END) ;
      if (!startItem || !endItem) {
         console.log('app element: ', xmlid, ' missing start or end tag') ;
         return ;
      }

      //get type and from attributes from start element by joining on element id
      let startId = startItem.id.value ;
      let startAllItems = appItems.filter(i => i.id.value === startId) ;
      let typeItem = startAllItems.find(i => i.attr && i.attr.value === 'type') ;
      let fromItem = startAllItems.find(i => i.attr && i.attr.value === 'from') ;
      if (!typeItem || !fromItem) {
         console.log('app element: ', xmlid, ' missing type or from attribute') ;
         return ;
      }

      //skip insertions (matches FILTER in original SPARQL)
      let comp_type = typeItem.val.value ;
      if (comp_type === 'insertion' || comp_type === 'insert') return ;

      let from_val     = fromItem.val.value ;  // e.g. "#Bae_MF_1_2445"
      let pos_start_nr = posStr2Nr(startItem.pos.value, title_short) ;
      let pos_end_nr   = posStr2Nr(endItem.pos.value,   title_short) ;

      //find nearest valid preceding anchor, skipping bad anchors
      //sort preceding anchors from nearest to farthest (descending order)
      let sortedPreceding = anchorNrs
         .filter(a => a < pos_start_nr)
         .sort((a, b) => b - a) ;

      let start_nr_target = null ;
      for (let anchorPos of sortedPreceding) {
         if (!badAnchorPositions.has(anchorPos)) {
            start_nr_target = anchorPos ;
            break ;
         }
      }

      if (start_nr_target === null) {
         console.error('ERROR: app element: ', xmlid, ' in ', title_short, ' - no valid preceding anchor found') ;
         return ;
      }

      //write TTL entry
      let uuid        = crypto.randomUUID() ;
      let resourceIri = prefInstance + uuid ;
      let ttl_tmp = resourceIri + LF ;
      ttl_tmp += TAB + 'a' + SPACE + prefOntology + 'AnnoTextCompTmp' + SEMICOLON + LF ;
      ttl_tmp += TAB + prefOntology + 'hasSource' + SPACE + QUOT + title_short + QUOT + '^^xsd:string' + SEMICOLON + LF ;
      ttl_tmp += TAB + prefOntology + 'start' + SPACE + QUOT + start_nr_target + QUOT + '^^xsd:string' + SEMICOLON + LF ;
      ttl_tmp += TAB + prefOntology + 'end' + SPACE + QUOT + pos_end_nr + QUOT + '^^xsd:string' + SEMICOLON + LF ;
      ttl_tmp += TAB + prefOntology + 'hasAttrValue' + SPACE + QUOT + from_val + QUOT + '^^xsd:string' + SEMICOLON + LF ;
      ttl_tmp += TAB + 'rdfs:isDefinedBy' + SPACE + QUOT + comp_type + QUOT + '^^xsd:string' + SEMICOLON + LF ;
      ttl_tmp += DOT + LF ;
      ttl += ttl_tmp + LF ;
   }) ;
}) ;

//write tmp ttl to file
let filepath_out = 'data/ttl/anno/anno_web/annoTextComp_tmp.ttl' ;
fs.writeFileSync(filepath_out, ttl) ;
console.log('ttl file written: ', filepath_out) ;
console.log('ttl data written: ', ttl.length, ' bytes') ;
