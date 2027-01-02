document.addEventListener('DOMContentLoaded', function () {

    // Populate year select (1872–1925), default 1898
    var yearSelect = document.getElementById('kalender-year-jump');
    for (var y = 1872; y <= 1925; y++) {
        var opt = document.createElement('option');
        opt.value = y;
        opt.textContent = y;
        if (y === 1898) opt.selected = true;
        yearSelect.appendChild(opt);
    }

    var calendarEl = document.getElementById('kalender-container');

    // Load annoDate.json and build calendar events
    fetch('data/json/anno/anno_web/annoDate.json')
        .then(function (response) { return response.json(); })
        .then(function (annoDateData) {

            var isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;
            var events = [];

            annoDateData.results.bindings.forEach(function (entry) {
                // Only entries with both when and content
                if (!entry.when || !entry.content) return;
                var when = entry.when.value;
                var content = entry.content.value;
                // Only full ISO dates YYYY-MM-DD
                if (!isoDatePattern.test(when)) return;

                var source = entry.source_target.value;
                var startNr = parseInt(entry.start_target.value, 10);
                var spanNr = startNr + 1;
                var spanId = 'text_' + source + '_' + spanNr;
                var url = 'synoptik.html#' + spanId;

                events.push({
                    title: content + ': ' + when,
                    start: when,
                    url: url
                });
            });

            // Init FullCalendar
            var calendar = new FullCalendar.Calendar(calendarEl, {
                initialView: 'dayGridMonth',
                locale: 'de',
                initialDate: '1898-01-01',
                validRange: {
                    start: '1872-01-01',
                    end: '1925-12-31'
                },
                headerToolbar: {
                    left: 'prev,next',
                    center: 'title',
                    right: 'dayGridMonth,listMonth'
                },
                events: events,
                eventClick: function (info) {
                    info.jsEvent.preventDefault();
                    window.location.href = info.event.url;
                },
                datesSet: function (info) {
                    yearSelect.value = info.view.currentStart.getFullYear();
                }
            });

            calendar.render();

            // Year-jump control
            yearSelect.addEventListener('change', function () {
                var year = parseInt(this.value);
                var current = calendar.getDate();
                calendar.gotoDate(new Date(year, current.getMonth(), 1));
            });
        });

});
