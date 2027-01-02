const axios = require('axios') ;
const fs = require('fs') ;

var gnSets_str = "" ;
var gnSet = "" ;
var gnUrl = "" ;

const GN_USERNAME = process.env.GN_USERNAME || '' ;
if (!GN_USERNAME) { console.warn('Warning: GN_USERNAME env var not set — GeoNames API will return HTML instead of RDF') ; }

let gn_json = {
    "head": {
        "vars": [
            "A",
            "B",
            "C",
            "D",
            "Lemma_gn",
            "Lat",
            "Long",
            "Wiki"
        ]
    },
    "results": {
        "bindings": []
    }
};
let gnSets = gn_json.results.bindings ;

async function getGnData(gnUrl, retries = 5, timeoutMs = 5000) {
    let config = {
        method: 'get',
        maxBodyLength: Infinity,
        url: gnUrl,
        headers: { },
        timeout: timeoutMs
    } ;
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            const response = await axios.request(config) ;
            return response ;
        } catch (error) {
            console.log(`Axios error for URL: ${gnUrl} - Error: ${error.message} (attempt ${attempt}/${retries})`) ;
            if (attempt < retries) {
                const delay = Math.pow(2, attempt) * 1000 ; // exponential backoff: 2s, 4s, 8s, 16s
                console.log(`Retrying in ${delay / 1000}s...`) ;
                await new Promise(resolve => setTimeout(resolve, delay)) ;
            } else {
                throw error ;
            }
        }
    }
}

function extractGeonameId(url) {
    // e.g. https://www.geonames.org/3186886/zagreb.html -> 3186886
    const match = url.match(/geonames\.org\/(\d+)/) ;
    return match ? match[1] : null ;
}

async function getGNDData(gndUrl) {
    let config = {
      method: 'get',
      maxBodyLength: Infinity,
      url: gndUrl,
      headers: { }
    };  
    const response = await axios.request(config)
    .catch(error => {
        console.log(error) ;
    }) ;    
    return response ;
  }

(async () => {
    
    var json = fs.readFileSync('./data/json/anno/register/tmp/register_place_xlsx.json', 'utf8');
    console.log('json data read: ', json.length, ' bytes')
    var jsonJS = JSON.parse(json) ;
    var places = jsonJS.Tabelle1.slice(1) ;  // skip header row
  
    console.log('start gn api calls') ;
  
    for (const item of places) {
      //check if geoname url exists
        if (item.C && item.C.includes('https')) {
            if(item.C.includes('geonames')) {
                const gnId = extractGeonameId(item.C) ;
                if (!gnId) {
                    console.log('Could not extract geoname ID from:', item.C) ;
                    gnSet = item ;
                    gnSets.push(gnSet) ;
                    continue ;
                }
                gnUrl = `https://secure.geonames.org/getJSON?geonameId=${gnId}&username=${GN_USERNAME}` ;
                console.log('gnUrl = ', gnUrl) ;

                try {
                    let data ;
                    await getGnData(gnUrl).then(response => {
                        data = response.data ;
                    })
                    if (data.status) {
                        console.log('GeoNames API error for ID', gnId, ':', data.status.message) ;
                        gnSet = item ;
                        gnSets.push(gnSet) ;
                        continue ;
                    }
                    item.Lemma_gn = data.toponymName ;
                    item.Lat = data.lat ;
                    item.Long = data.lng ;
                    if (data.wikipediaURL && data.wikipediaURL.includes('en.wikipedia')) {
                        item.Wiki = 'https://' + data.wikipediaURL ;
                    }
                    gnSet = item ;
                    gnSets.push(gnSet) ;
                } catch (error) {
                    console.log('Error fetching data for ID:', gnId, '- Error:', error.message) ;
                    gnSet = item ;
                    gnSets.push(gnSet) ;
                }                
            } else {
                if(item.C.includes('gnd')) {                    
                    gnSet = item ;
                    gnSets.push(gnSet) ;                    
                }
            }
        } else {            
            //add item
            console.log('Error:', item.C, ' without https found') ;            
            gnSet = item ;
            gnSets.push(gnSet) ;
        }      
    }          
    console.log('end api calls') ;    
    //put gnSets into gn_json
    gn_json.results.bindings = gnSets ;
    gnSets_str = JSON.stringify(gn_json) ;
    fs.writeFileSync('./data/json/anno/register/tmp/register_place_geo.json', gnSets_str) ;
    console.log('json data write: ', gnSets_str.length, ' bytes') ;
  })() ;