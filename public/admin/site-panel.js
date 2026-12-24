(function () {
  var days = [];
  function api(method, body) {
    return fetch('/api/admin/site', {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      if (r.status === 401) { location.href = '/admin'; throw new Error('signed out'); }
      return r.json();
    });
  }
  function flash(id, text) {
    var el = document.getElementById(id);
    el.textContent = text;
    setTimeout(function () { if (el.textContent === text) el.textContent = ''; }, 4000);
  }
  function fill(site) {
    if (!site) return;
    days = site.days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    var a = site.announcement || {};
    document.getElementById('noticeText').value = a.text || '';
    document.getElementById('noticeUntil').value = a.until || '';
    var live = a.text ? (a.until ? 'Live on your site through ' + a.until + '.' : 'Live on your site now.') : 'Nothing posted right now.';
    document.getElementById('noticeStatus').textContent = live;
    document.getElementById('schedRows').innerHTML = days.map(function (d) {
      return '<label><span>' + d + '</span><input data-day="' + d + '" maxlength="160" placeholder="No classes"></label>';
    }).join('');
    days.forEach(function (d) {
      document.querySelector('[data-day="' + d + '"]').value = (site.schedule || {})[d] || '';
    });
    document.getElementById('schedNote').value = site.scheduleNote || '';
  }
  api('GET').then(fill);

  document.getElementById('noticeForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var text = document.getElementById('noticeText').value.trim();
    if (!text) { flash('noticeStatus', 'Type your update first.'); return; }
    api('PUT', { announcement: { text: text, until: document.getElementById('noticeUntil').value } }).then(function (j) {
      fill(j.site); flash('noticeStatus', 'Posted. It is on your site now.');
    });
  });
  document.getElementById('noticeClear').addEventListener('click', function () {
    api('PUT', { announcement: { text: '', until: '' } }).then(function (j) {
      fill(j.site); flash('noticeStatus', 'Taken down.');
    });
  });
  document.getElementById('schedForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var schedule = {};
    days.forEach(function (d) { schedule[d] = document.querySelector('[data-day="' + d + '"]').value; });
    api('PUT', { schedule: schedule, scheduleNote: document.getElementById('schedNote').value }).then(function (j) {
      fill(j.site); flash('schedStatus', 'Schedule saved.');
    });
  });
})();
