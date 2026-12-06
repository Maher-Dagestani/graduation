the GOAL: 
	create a website for kfupm graduates who will attend the graduation day, one personalized arabic RTL journey built on the data in extra-sources/.

SOURCES (original competition docs): extra-sources/ - KFUPM graduation technical-track guide plus its attachments (seating plan V5, stadium gates map, march route and line-up, vehicles and buses plans, mock graduates and stations data).


development:
	- the repo is this one: https://github.com/Maher-Dagestani/graduation
	- stations, dates, colleges, seats and gates are read from the json, never written in code
	- after you finish your work create unit testings and run them, make sure eveything function properly or fix it
	- after you finish, make sure you edit the testing files at: tests/ (run: `python -m pytest tests/`, and it runs on its own on every merge to main via .github/workflows/tests.yml)
	- follow the 10 huristics of ui


NON-TECHNICAL-use-cases:
	admins:
		admin can edit the graduates json from his menu: change any field, add a profile, remove one
		admin can edit the stations json from his menu: windows, title, question, summary, steps, what to bring, links, the male and female blocks, and their order
		admin can edit the colors and fonts of every category from his menu
		admin can write an announcement for each category, it shows in the app as a banner
		every save is checked against the schema, a backup copy is kept, then the json is replaced
		no terminal and no redeploy for any of the above

	normal users:
		normal user can sign in using there college id, gmail, and new password, and can login later using gmail OR id and password
		the app opens on the station that matches today in damam.
		the user sees only his current station: steps, what to bring, next deadline
		the user sees his name, college, progress out of 11, and the countdown to the ceremony
		the user sees his zone, row and seat on the stadium plan, and the route to the stage
		the user sees his college position in the march and which colleges come before and after
		the user sees his assigned exit after the ceremony


TECHNICAL-USE-CASES:
	one timeline of 11 stations from stations.json, each with opens_at and closes_at
	today rule: the station with the latest opens_at that is <= now and now < closes_at, a tie goes to the lower order, before the first window show 1, after the last show 11
	a profile is identified by graduate_id, student_id is not unique
	gathering_point is not in the json, derive building 54 for male and 60 for female
	category comes from gender + degree, march position from march_group + college_order_in_march
	seats are pre assigned by the university: zone, row, number, the app never assigns or swaps one
	guests use gates 1, 2 and 4 and have no journey
	the app reads and writes data/ only, extra-sources/ stays untouched
	‫‪Next.js‬‬ ‫أو‬ ‫‪،Django‬‬ ‫والتقنية‬ ‫اإللزامية‬ ‫للتصميم‬ ‫الثاليث‬ ‫األبعاد‪:‬‬ ‫‪Three.js
	‬must be stateless
	must use multi threading
	use python for backend, and html,css, javascript for frontend, ‬ and u must use the ones above
	the frontend should requist a fetch every 5 minutes, and not crash if there is no internet
	if there is no internet, everything should still be saved in the cashe and works properly
	same for login cridintial, they should be saved in long term cashe
	the frontend should be sent once only, and the user only fetch the data every 5 minutes which should be MINIMAL SIZE IN BITS
	expected workflow is 10k users, simentanuasly
	host it under kfupm.aimaher.com, and make email at hello@kfupm.aimaher.com
	send an email once user loggin with the gmail for the first time, and whenever new task is happeining
	


CLASS-DIAGRAMS:
	ids: read the id json and pull in the ids
	events: reads the other json
	admin: the portal to edit the jsons in a gui
	server: serves the data to the internet
	gmail job: add the gmail api
	frontend files
	


BRAND-DOC:

   fonts:
	Titles:
		- English: Orbitron
		- Arabic: Reem Kufi

	Everything else:
		- English: Space Grotesk
		- Arabic: Tajawal

   colors:

	LIGHT MODE
		primary      #08483C
		accent       #BE8C15
		background   #FBF0DB
		background2  #F1E2C3
		text         #061219
		text2        #5B5A4E

	DARK MODE
		primary      #0F6151
		accent       #E2AE3E
		background   #0A1310
		background2  #1A3126
		text         #FCF4E4
		text2        #BCB29B
