// Invented meetings with hand-labelled action items. "tune" meetings were used
// while writing the rules. "check" meetings were kept back to score the result.
globalThis.SAMPLE_MEETINGS = [
{ id: 'website', split: 'tune', title: 'Website launch', text: `Website launch catch-up
Date: 10 February 2026
Attendees: Mere Walker, Tom Hughes, Priya Nair, Sam Okafor

[00:00:04] Mere Walker: Morning everyone. Can you all hear me okay?
[00:00:09] Tom Hughes: Yep, loud and clear.
[00:00:12] Mere Walker: Great. I'll share my screen. So the launch is still set for 3 March. Tom, where are we with the homepage?
[00:00:31] Tom Hughes: The layout's finished. I still need to compress the images, I'll do that by Thursday.
[00:00:42] Mere Walker: Perfect. Priya, can you send me the final copy for the About page?
[00:00:50] Priya Nair: Sure, I'll have it to you by end of day tomorrow.
[00:00:57] Mere Walker: Thanks. The accessibility audit hasn't been booked yet. Can someone sort that out?
[00:01:05] Sam Okafor: I can take that. The agency usually needs a week's notice.
[00:01:13] Mere Walker: Lovely. We should have done it in January, to be honest.
[00:01:20] Tom Hughes: If we slip on the audit, we would have to move the launch.
[00:01:27] Mere Walker: Agreed. Sam, please make sure the agency knows about the 3 March date.
[00:01:34] Sam Okafor: Will do.
[00:01:37] Priya Nair: I sent the press release to the printer last Friday, by the way.
[00:01:44] Mere Walker: Oh good. And we need to update the privacy policy before the launch.
[00:01:52] Tom Hughes: That's a legal thing. I'll ask Hana in legal to review it next week.
[00:02:00] Mere Walker: Great. Let's move on to the budget. We've spent about 60 percent.
[00:02:09] Priya Nair: That sounds about right.
[00:02:12] Mere Walker: Okay, thanks everyone. See you next Tuesday.`,
  gold: [
    { task: 'Compress the homepage images', owners: ['Tom Hughes'], due: '2026-02-12' },
    { task: 'Send Mere the final copy for the About page', owners: ['Priya Nair'], due: '2026-02-11' },
    { task: 'Book the accessibility audit', owners: ['Sam Okafor'], due: null },
    { task: 'Make sure the agency knows about the 3 March date', owners: ['Sam Okafor'], due: null },
    { task: 'Update the privacy policy before the launch', owners: [], due: null },
    { task: 'Ask Hana in legal to review the privacy policy', owners: ['Tom Hughes'], due: '2026-02-20' },
  ] },
{ id: 'cafe', split: 'tune', title: 'Café roster (two people)', text: `Date: 2026-04-15
Jo: Right, the roster for Anzac weekend. We're two people short.
Ari: Yeah, I saw that. I can ring Nikau and see if he wants the Saturday shift.
Jo: That'd be great. Could you also check whether Bella is back from leave?
Ari: Yep, I'll message her tonight.
Jo: Cheers. I'm going to order extra milk, last year we ran out by ten.
Ari: Ha, yes. That was a nightmare.
Jo: And the coffee machine is making that noise again.
Ari: I think it's the pump. Do you want me to call the technician?
Jo: Yes please. Before Friday if you can.
Ari: No problem.
Jo: I was going to repaint the counter as well, but don't worry about that for now.
Ari: Fair enough. I'll be away on the 28th, remember.
Jo: Oh right. I need to find someone to cover you then.
Ari: You could ask Tess.
Jo: Good idea. I'll text her this afternoon.`,
  gold: [
    { task: 'Ring Nikau about the Saturday shift', owners: ['Ari'], due: null },
    { task: 'Check whether Bella is back from leave', owners: ['Ari'], due: '2026-04-15' },
    { task: 'Order extra milk', owners: ['Jo'], due: null },
    { task: 'Call the coffee machine technician', owners: ['Ari'], due: '2026-04-17' },
    { task: 'Find someone to cover Ari on the 28th', owners: ['Jo'], due: null },
    { task: 'Ask Tess to cover (by text)', owners: ['Jo'], due: '2026-04-15' },
  ] },
{ id: 'sprint', split: 'tune', title: 'Sprint planning (WebVTT)', text: `WEBVTT
NOTE recorded 2026-06-08

1
00:00:01.000 --> 00:00:06.000
<v Lena Fischer>Okay, let's get started. Login bug first. Who can pick that up?</v>

2
00:00:06.500 --> 00:00:11.000
<v Dev Patel>I'll take it. I should have a fix ready by Wednesday.</v>

3
00:00:11.500 --> 00:00:19.000
<v Lena Fischer>Thanks Dev. Marcus, you're going to write the migration script, right?</v>

4
00:00:19.500 --> 00:00:24.000
<v Marcus Lee>Yeah. And I'll test it on staging before we touch production.</v>

5
00:00:24.500 --> 00:00:33.000
<v Lena Fischer>Good. The release notes are a mess. Dev, could you tidy them up by Friday?</v>

6
00:00:33.500 --> 00:00:39.000
<v Dev Patel>Sorry, I can't, I'm flat out with the login fix.</v>

7
00:00:39.500 --> 00:00:43.000
<v Aroha Tane>I can do it. Friday's fine.</v>

8
00:00:43.500 --> 00:00:52.000
<v Lena Fischer>Awesome. I think the search feature will need more time. We'll see how it goes.</v>

9
00:00:52.500 --> 00:01:00.000
<v Marcus Lee>We really need to upgrade the test server at some point.</v>

10
00:01:00.500 --> 00:01:09.000
<v Lena Fischer>True. So to recap, Dev is fixing the login bug, Marcus has the migration, and Aroha will do the release notes.</v>`,
  date: '2026-06-08',
  gold: [
    { task: 'Fix the login bug', owners: ['Dev Patel'], due: '2026-06-10' },
    { task: 'Write the migration script', owners: ['Marcus Lee'], due: null },
    { task: 'Test the migration script on staging', owners: ['Marcus Lee'], due: null },
    { task: 'Tidy up the release notes', owners: ['Aroha Tane'], due: '2026-06-12' },
    { task: 'Upgrade the test server', owners: [], due: null },
  ] },
{ id: 'committee', split: 'tune', title: 'School fair committee', text: `Meeting: School fair committee, 5 May 2026
Ngaire: Okay, stalls. We have twelve confirmed and three maybes.
Colin: I'll chase the three maybes this week.
Ngaire: Thank you. Fatima and Colin, can you put together a map of the field?
Fatima: Yes, we can do that. When do you need it?
Ngaire: By the 20th.
Fatima: Fine.
Colin: What about the sausage sizzle? Last year the school supplied the barbecue.
Ngaire: Fatima, would you mind asking the caretaker about the barbecue?
Fatima: Already done, he said yes.
Ngaire: Brilliant. Then we just need someone to buy the sausages.
Colin: My brother works at the butcher, I'll talk to him about a discount.
Ngaire: Great. Action: Colin to update the budget spreadsheet by Monday.
Colin: Okay.
Ngaire: I'll book the bouncy castle tomorrow. Actually, let's make that Thursday, I'm at work all day tomorrow.
Fatima: You're a star.
Ngaire: Ha. Any other business? No? Then I'll let you all go.`,
  gold: [
    { task: 'Chase the three maybe stalls', owners: ['Colin'], due: '2026-05-08' },
    { task: 'Put together a map of the field', owners: ['Fatima', 'Colin'], due: '2026-05-20' },
    { task: 'Buy the sausages', owners: [], due: null },
    { task: 'Talk to brother at the butcher about a discount', owners: ['Colin'], due: null },
    { task: 'Update the budget spreadsheet', owners: ['Colin'], due: '2026-05-11' },
    { task: 'Book the bouncy castle', owners: ['Ngaire'], due: '2026-05-07' },
  ] },

{ id: 'clinic', split: 'tune', title: 'Clinic operations', text: `Clinic operations meeting
Date: 14/07/2026

09:02 Dr Rewi: Let's start with the waiting times. They crept up again in June.
09:03 Hannah: They did. I've pulled the numbers and I'll circulate them after this.
09:03 Dr Rewi: Thanks. Do we know what's causing it?
09:04 Luis: Mostly the phone bookings. The online form was down for four days.
09:05 Dr Rewi: Okay. Luis, I'd like you to get a quote for a new booking system by the end of the month.
09:05 Luis: Sure thing.
09:06 Hannah: Could we also look at hiring a second receptionist?
09:06 Dr Rewi: Maybe. Hannah, put a short business case together and we'll look at it in August.
09:07 Hannah: Okay, I'll have a draft to you by next Friday.
09:08 Luis: The vaccine fridge alarm went off twice last week.
09:08 Dr Rewi: That's not good. Somebody has to ring the supplier today.
09:09 Luis: I'll do it straight after this.
09:09 Dr Rewi: Thank you. I will write to the DHB about the funding gap myself.
09:10 Hannah: They said they would reply within ten days last time.
09:11 Dr Rewi: They did not. Anyway, next item. The staff survey.
09:12 Hannah: Results are in. I don't think we need to do anything until the board has seen them.
09:12 Dr Rewi: Fine. Thanks both.`,
  gold: [
    { task: 'Circulate the waiting time numbers', owners: ['Hannah'], due: '2026-07-14' },
    { task: 'Get a quote for a new booking system', owners: ['Luis'], due: '2026-07-31' },
    { task: 'Put together a business case for a second receptionist', owners: ['Hannah'], due: '2026-07-24' },
    { task: 'Ring the vaccine fridge supplier', owners: ['Luis'], due: '2026-07-14' },
    { task: 'Write to the DHB about the funding gap', owners: ['Dr Rewi'], due: null },
  ] },
{ id: 'marketing', split: 'tune', title: 'Campaign review', text: `Date: 2 September 2026
Olivia Grant  0:03
Hi all. Quick one today. Ben, how did the newsletter go?

Ben Tamihere  0:09
Open rate was 41 percent, so pretty good. The click rate was poor though.

Olivia Grant  0:18
Can you find out which links people actually clicked?

Ben Tamihere  0:22
Yeah, I'll dig into it and post the results in the channel by Monday.

Yuki Sato  0:30
I'm meeting the photographer on Thursday. Do you want me to ask about the product shots?

Olivia Grant  0:37
Yes, and ask for the raw files too.

Yuki Sato  0:41
Got it.

Olivia Grant  0:44
The landing page still says winter sale. That needs to be changed today.

Ben Tamihere  0:50
My fault. I'll fix it now.

Olivia Grant  0:54
Thanks. I need to approve the ad spend, and Yuki will brief the agency once that's done.

Yuki Sato  1:02
Works for me. Should we invite Raj to the next review?

Olivia Grant  1:07
Good call, I'll add him to the invite.

Ben Tamihere  1:11
I'll be on leave from the 14th, just so you know.

Olivia Grant  1:15
Noted. Let's talk about your handover next week. That's it from me.`,
  gold: [
    { task: 'Find out which newsletter links people clicked and post the results in the channel', owners: ['Ben Tamihere'], due: '2026-09-07' },
    { task: 'Ask the photographer about the product shots and raw files', owners: ['Yuki Sato'], due: '2026-09-03' },
    { task: 'Fix the landing page that still says winter sale', owners: ['Ben Tamihere'], due: '2026-09-02' },
    { task: 'Approve the ad spend', owners: ['Olivia Grant'], due: null },
    { task: 'Brief the agency', owners: ['Yuki Sato'], due: null },
    { task: 'Add Raj to the review invite', owners: ['Olivia Grant'], due: null },
  ] },
{ id: 'thesis', split: 'tune', title: 'Supervision meeting', text: `Date: 2026-03-19
Supervisor: How is the literature review coming along?
Student: Slowly. I've read about forty papers. I still have to write up the section on bias.
Supervisor: That's fine. Try to get me a full draft by the 10th of April.
Student: Okay, that should be doable.
Supervisor: And have you submitted the ethics form?
Student: Not yet. I'll submit it tomorrow.
Supervisor: Please do, the committee only meets once a month. I'll email the chair so they know it's coming.
Student: Thank you. I wasn't sure which statistical test to use.
Supervisor: You might want to talk to Ingrid, she knows this area well.
Student: Right, I'll set up a meeting with her.
Supervisor: Good. I can send you two papers on mixed models as well.
Student: That would be great.
Supervisor: You'll need to rerun the baseline with the cleaned data before we meet again.
Student: Yes, it takes about a day to run.
Supervisor: Great. I think you're in good shape.`,
  gold: [
    { task: 'Write up the section on bias', owners: ['Student'], due: null },
    { task: 'Get the supervisor a full draft of the literature review', owners: ['Student'], due: '2026-04-10' },
    { task: 'Submit the ethics form', owners: ['Student'], due: '2026-03-20' },
    { task: 'Email the chair that the ethics form is coming', owners: ['Supervisor'], due: null },
    { task: 'Set up a meeting with Ingrid about the statistical test', owners: ['Student'], due: null },
    { task: 'Send two papers on mixed models', owners: ['Supervisor'], due: null },
    { task: 'Rerun the baseline with the cleaned data', owners: ['Student'], due: null },
  ] },
{ id: 'house', split: 'tune', title: 'Renovation site meeting', text: `Date: 12 October 2026
Pete: The framing's done. Inspector comes Wednesday.
Kiri: Good. Do we need to be here for that?
Pete: No, I'll meet him. But you do need to choose the tiles this week, otherwise we lose the slot.
Kiri: Okay, we'll go to the shop on Saturday.
Pete: That's cutting it fine. Can you make it Thursday?
Kiri: Alright, Thursday.
Anton: I noticed a leak under the laundry window.
Pete: Yeah, the flashing. My guys will reseal it tomorrow.
Anton: Great. And what about the invoice? It had the wrong address on it.
Pete: Ah, sorry. I'll get the office to send a new one.
Anton: Thanks. I'll pay it as soon as it arrives.
Kiri: Anton, don't forget to ring the bank about the next payment.
Anton: I know, I know. I'll call them this afternoon.
Pete: If the weather holds, we could have the roof on by the end of the month.
Kiri: Fingers crossed. Someone should tell the neighbours about the crane.
Pete: I normally do a letterbox drop. I'll sort it.
Kiri: Perfect.`,
  gold: [
    { task: 'Meet the inspector', owners: ['Pete'], due: '2026-10-14' },
    { task: 'Choose the tiles', owners: ['Kiri'], due: '2026-10-15' },
    { task: 'Reseal the leak under the laundry window', owners: ['Pete'], due: '2026-10-13' },
    { task: 'Get the office to send a new invoice', owners: ['Pete'], due: null },
    { task: 'Pay the new invoice', owners: ['Anton'], due: null },
    { task: 'Ring the bank about the next payment', owners: ['Anton'], due: '2026-10-12' },
    { task: 'Tell the neighbours about the crane', owners: ['Pete'], due: null },
  ] },
{ id: 'warehouse', split: 'check', title: 'Warehouse stand-up', text: `Date: 2026-08-17
Grace: Morning team. First thing, the forklift service is overdue.
Mo: I know, I rang them on Friday and nobody picked up. I'll try them again after lunch.
Grace: Okay. Tyler, what happened with the damaged pallets?
Tyler: Six of them. I've taken photos. I just need to fill in the claim form.
Grace: Can you get that in by Wednesday? The insurer has a deadline.
Tyler: Yep, no worries.
Mo: We're nearly out of shrink wrap as well.
Grace: Right, I'll order some more this morning.
Tyler: And the light in aisle four is flickering.
Grace: Mo, could you have a look at that when you get a minute?
Mo: Sure.
Grace: Head office are visiting on the 26th, so we need to tidy the loading bay before then.
Tyler: They said that last month too and never turned up.
Grace: Ha, true. I'll check with them. Okay, that's us.`,
  gold: [
    { task: 'Try ringing the forklift service again', owners: ['Mo'], due: '2026-08-17' },
    { task: 'Fill in the claim form for the damaged pallets', owners: ['Tyler'], due: '2026-08-19' },
    { task: 'Order more shrink wrap', owners: ['Grace'], due: '2026-08-17' },
    { task: 'Look at the flickering light in aisle four', owners: ['Mo'], due: null },
    { task: 'Tidy the loading bay', owners: [], due: '2026-08-26' },
    { task: 'Check with head office about the visit', owners: ['Grace'], due: null },
  ] },
{ id: 'hiring', split: 'check', title: 'Hiring panel', text: `Hiring panel, 23 November 2026

[10:01] Wiremu Paki: Thanks for joining. We've got 48 applications for the analyst role.
[10:01] Elena Rossi: That's more than I expected.
[10:02] Wiremu Paki: Same. Elena and Josh, can you each score half of them by the end of next week?
[10:02] Josh Kim: That works. Which half do I take?
[10:03] Wiremu Paki: You take A to K. Elena takes the rest.
[10:03] Elena Rossi: Fine by me. Is the scoring sheet the same as last time?
[10:04] Wiremu Paki: Nearly. I'll update it tonight and share the link.
[10:05] Josh Kim: Do we have a budget for interview travel?
[10:05] Wiremu Paki: Not sure. Let me check with finance.
[10:06] Elena Rossi: We also promised the last candidate some feedback.
[10:06] Wiremu Paki: Oh no, we did. Josh, you interviewed her. Would you be able to write to her?
[10:07] Josh Kim: Yes, I'll do it today.
[10:07] Elena Rossi: I might be late on Thursday, by the way. Dentist.
[10:08] Wiremu Paki: No problem. I'll send out interview times once the scores are in.`,
  gold: [
    { task: 'Score half of the applications', owners: ['Elena Rossi', 'Josh Kim'], due: '2026-12-04' },
    { task: 'Update the scoring sheet and share the link', owners: ['Wiremu Paki'], due: '2026-11-23' },
    { task: 'Check with finance about a budget for interview travel', owners: ['Wiremu Paki'], due: null },
    { task: 'Write to the last candidate with feedback', owners: ['Josh Kim'], due: '2026-11-23' },
    { task: 'Send out interview times once the scores are in', owners: ['Wiremu Paki'], due: null },
  ] },
{ id: 'flat', split: 'check', title: 'Flat meeting', text: `Date: 1 March 2026
Zoe: Okay, power bill. It's due on the 9th.
Hemi: How much?
Zoe: 240. Everyone needs to pay me 60 by Friday.
Hemi: Sweet.
Lucas: Can do. Also, the oven door is broken again.
Zoe: Ugh. I'll email the landlord.
Hemi: You emailed him last time and he ignored it. Maybe I should ring him instead.
Zoe: Yes, please ring him.
Hemi: Okay, will do tomorrow.
Lucas: Who's putting the bins out this week?
Hemi: It's your turn, mate.
Lucas: Is it? Fine, I'll put them out tonight.
Zoe: And someone left the gate open yesterday. Please keep it shut because of the dog.
Lucas: That was me, sorry.
Zoe: Last thing. I want to get a new vacuum. I found one for 150.
Hemi: Send us the link and we'll have a think.
Zoe: Okay, I'll post it in the chat.`,
  gold: [
    { task: 'Pay Zoe 60 for the power bill', owners: [], due: '2026-03-06' },
    { task: 'Ring the landlord about the oven door', owners: ['Hemi'], due: '2026-03-02' },
    { task: 'Put the bins out', owners: ['Lucas'], due: '2026-03-01' },
    { task: 'Post the link to the new vacuum in the chat', owners: ['Zoe'], due: null },
  ] },
{ id: 'product', split: 'check', title: 'Product and legal', text: `Date: 29 September 2026
Attendees: Amara Obi, Finn Larsen, Rachel Stone

Amara Obi: So the data export feature. Finn, are we on track?
Finn Larsen: Mostly. The CSV part works. I'm still waiting on legal for the retention wording.
Rachel Stone: Sorry, that's on me. You'll have it by close of business Thursday.
Finn Larsen: Great, then I can wrap up the settings page on Friday.
Amara Obi: Good. Rachel, we'll also need a data processing agreement with the new vendor. Could you draft one?
Rachel Stone: I can, but I need the vendor's address and company number.
Amara Obi: I'll dig those out and send them through this afternoon.
Finn Larsen: One more thing, two customers reported that the export times out on big accounts.
Amara Obi: How big?
Finn Larsen: Over a million rows. I'm going to add a background job for those.
Amara Obi: Makes sense. Let's hold the announcement until that's fixed. I'd rather not rush it.
Rachel Stone: Agreed.
Amara Obi: Finn, please write up the timeout issue so support know what to say.
Finn Larsen: Will do.
Amara Obi: And I'll move our next check-in to the 13th.`,
  gold: [
    { task: 'Send Finn the retention wording', owners: ['Rachel Stone'], due: '2026-10-01' },
    { task: 'Wrap up the settings page', owners: ['Finn Larsen'], due: '2026-10-02' },
    { task: 'Draft a data processing agreement with the new vendor', owners: ['Rachel Stone'], due: null },
    { task: "Send Rachel the vendor's address and company number", owners: ['Amara Obi'], due: '2026-09-29' },
    { task: 'Add a background job for big exports', owners: ['Finn Larsen'], due: null },
    { task: 'Write up the timeout issue for support', owners: ['Finn Larsen'], due: null },
    { task: 'Move the next check-in to the 13th', owners: ['Amara Obi'], due: null },
  ] },
// 25 utterances before the first labelled action item to the end of AMI meeting
// IS1009c (AMI Meeting Corpus, CC BY 4.0). Speakers are shown by role.
{ id: 'ami', split: 'real', title: 'Real recorded meeting (AMI corpus)', date: '2005-02-01', text: "[28:05] Project Manager: And Not sure what they mean by supplements.\n[28:07] Interface Designer: And\n[28:09] Industrial Designer: Yeah.\n[28:09] Marketing Expert: Well, I think that\n[28:09] Interface Designer: Supplements like different types of features buttons, like can have a f mute button or a swapping button.\n[28:12] Marketing Expert: Yeah, or or like her speech recognition would also be a supplement.\n[28:13] Project Manager: Oh, like Oh.\n[28:16] Marketing Expert: Her speech recognition feature would be a supplement.\n[28:17] Project Manager: A what? Right, right, right, mm-hmm.\n[28:18] Interface Designer: Recogniser. Yes.\n[28:18] Industrial Designer: Mm yeah.\n[28:20] Marketing Expert: Okay, so why don't we put down speech recognition if possible pending some more research from our industrial engineer on how expensive that is.\n[28:23] Industrial Designer: Hmm. Mm-hmm. Yeah.\n[28:27] Project Manager: Right.\n[28:27] Interface Designer: Yes.\n[28:31] Project Manager: Okay. Uh our next meeting will be in thirty minutes, and the uh I_D_ is to this is the individual actions to be taken until then, to have the look and feel design, and uh the U_I_D_ is supposed to uh come up with the user interface design,\n[28:57] Industrial Designer: Mm-hmm.\n[28:58] Project Manager: and the marketing expert with the product evaluation.\n[29:02] Marketing Expert: Okay.\n[29:03] Project Manager: In this phase, the two of you, Jana and Francine, have to work together on a prototype using modelling clay, it says here.\n[29:08] Interface Designer: Okay.\n[29:12] Project Manager: You will receive specific instructions will be sent to you by your coaches.\n[29:13] Industrial Designer: Mm-hmm.\n[29:18] Interface Designer: Okay.\n[29:19] Project Manager: Um if you have any questions, you know, you you can always uh contact me um or uh or your coach, I suppose.\n[29:29] Marketing Expert: Wherever they're hiding?\n[29:33] Project Manager: Um so um I think we conclude the meeting here and we come back in uh uh thirty minutes, according to our timetable here.\n[29:41] Industrial Designer: Yeah.\n[29:41] Interface Designer: Okay.\n[29:47] Project Manager: Thank you very much.\n[29:48] Industrial Designer: Thank you.\n[29:48] Interface Designer: Thank you." },
];
