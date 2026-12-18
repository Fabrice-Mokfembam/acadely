import test from 'node:test';
import assert from 'node:assert/strict';
import {configuredChannels,deliveryRequest,type Delivery} from '../lib/notification-delivery.ts';
const job:Delivery={id:'job-1',channel:'email',attempts:1,title:'Marks reopened',body:'Form 1 Maths',href:'/submissions?sequence=1',email:'teacher@example.com',phone:'+237699000000',school:'Example Academy'};
const env={APP_URL:'https://example.com',RESEND_API_KEY:'test',NOTIFICATION_FROM_EMAIL:'Acadely <notifications@example.com>',WHATSAPP_ACCESS_TOKEN:'test',WHATSAPP_PHONE_NUMBER_ID:'123',WHATSAPP_API_VERSION:'v23.0',WHATSAPP_TEMPLATE_NAME:'academic_notification',WHATSAPP_TEMPLATE_LANGUAGE:'en'};
test('notification channels require complete configuration and email retries use a stable key',()=>{
 assert.deepEqual(configuredChannels({APP_URL:env.APP_URL}),[]);
 assert.deepEqual(configuredChannels(env),['email','whatsapp']);
 const request=deliveryRequest(job,env);
 assert.equal((request.init.headers as Record<string,string>)['Idempotency-Key'],'acadely/job-1');
 const body=JSON.parse(String(request.init.body));
 assert.deepEqual(body.to,[job.email]);assert.match(body.text,/https:\/\/example.com\/submissions/);
});
test('WhatsApp delivery uses approved template parameters and international number',()=>{
 const request=deliveryRequest({...job,channel:'whatsapp'},env);
 const body=JSON.parse(String(request.init.body));
 assert.equal(body.to,'237699000000');
 assert.equal(body.type,'template');
 assert.equal(body.template.name,'academic_notification');
 assert.equal(body.template.components[0].parameters.length,4);
});
