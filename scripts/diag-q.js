(async () => {
  console.log('secrets presentes', !!process.env.SFA, !!process.env.SFS, 'len', (process.env.SFA || '').length, (process.env.SFS || '').length);
  const r = await fetch('https://rtc.live.cloudflare.com/v1/apps/' + process.env.SFA + '/sessions/new', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.SFS } });
  const t = await r.text(); console.log('SFU status', r.status, t.replace(/[0-9a-f]{32,}/g, '<id>').slice(0, 200));
})();
