const fs = require('fs');

// Load text metadata for display titles
const mdata = JSON.parse(fs.readFileSync('data/json/text/mdata/text_mdata.json', 'utf8'));
const titleMap = {};
mdata.results.bindings.forEach(b => {
    titleMap[b.title.short] = b.title.display;
});

// Process all *_all.json text files
const textDir = 'data/json/text/all/';
const textFiles = fs.readdirSync(textDir).filter(f => f.endsWith('_all.json'));

const events = [];

textFiles.forEach(fileName => {
    const shortId = fileName.replace('_all.json', '');
    const displayTitle = titleMap[shortId] || shortId;
    const data = JSON.parse(fs.readFileSync(textDir + fileName, 'utf8'));

    data.results.bindings.forEach(b => {
        if (
            b.attr && b.attr.value === 'when' &&
            b.name && b.name.value.endsWith('/date') &&
            b.val && b.val.value &&
            b.pos && b.pos.value
        ) {
            const dateStr = b.val.value;
            const pos = b.pos.value;

            // Accept YYYY-MM-DD (exact) and YYYY-MM (partial → 1st of month)
            const fullDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
            const partialDate = /^\d{4}-\d{2}$/.test(dateStr);

            if (fullDate || partialDate) {
                events.push({
                    start: fullDate ? dateStr : dateStr + '-01',
                    title: displayTitle,
                    extendedProps: {
                        source: shortId,
                        pos,
                        dateExact: fullDate
                    },
                    url: 'synoptik.html#' + pos
                });
            }
        }
    });
});

events.sort((a, b) => a.start.localeCompare(b.start));

fs.writeFileSync('html/data/json/calendar_events.json', JSON.stringify(events, null, 2));
console.log('Generated ' + events.length + ' calendar events.');
