const url=process.env.APP_URL;
const secret=process.env.NOTIFICATION_CRON_SECRET;
if(!url||!secret)throw Error('Configure APP_URL and NOTIFICATION_CRON_SECRET.');
const response=await fetch(new URL('/api/notifications/dispatch',url),{method:'POST',headers:{Authorization:`Bearer ${secret}`}});
const result=await response.json();
console.log(JSON.stringify(result));
if(!response.ok)process.exitCode=1;
