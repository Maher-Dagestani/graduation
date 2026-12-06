the GOAL: 
	create an website for kfupm graduates and everyone who will attend the graduation day. 

SOURCES (original competition docs): extra-sources/ - KFUPM graduation technical-track guide plus its attachments (seating plan V5, stadium gates map, march route and line-up, vehicles and buses plans, mock graduates and stations data).

TECH STACK (fixed by the competition rules):
	- framework: Next.js (App Router) + TypeScript. the rules allow Next.js or Django, we take Next.js
	- 3D: Three.js. mandatory by the rules. shipped with a 2D / static fallback so weak phones still get a smooth page
	- styling: Tailwind CSS, Arabic-first RTL layout (the guide scores clean RTL lines and spacing)
	- data: the JSON files in extra-sources/ are the source of truth, read at runtime. no date, college, seat or station text is written inside the code
	- persistence: no database for the MVP. admin-created entities are saved to data/*.json with the same shape as the seed files, so the same classes read both
	- deploy: Vercel, one live URL that works on phone, tablet and desktop (required deliverable)
	- repo: public GitHub repo shared with the judges, README with run steps, tests run on every merge to main (.github/workflows/tests.yml)


development:
	- the whole code exist on the repo: https://github.com/ak-otabek/grad-journey, clone it: https://github.com/ak-otabek/grad-journey
	- after you finish your work create unit testings and run them, make sure eveything function properly or fix it
	- after you finish, make sure you edit the testing files at: tests/ (run: `python -m pytest tests/`, and it runs on its own on every merge to main via .github/workflows/tests.yml)


NON-TECHNICAL-use-cases:
	admins:
		admin can create new visetor type
		admin can create a new graduate student type. each color coded
		admin can create a new vesitor type, each color coded too
		admin can create a new timeline for each type
		admin can create an action for each type [an actions shows a message, e.g. now the students enter]
			the message does appear in the app with the timeline AND they reseave an email
		admin can create a point on the map, and can be assigned an max capacity
		there is an special node than inheret from the one above, and add a queue so people comes one by one with control of a police man
			this can be used in case a point gets alot of trafic
		points should later appear on the map, so the user does not create duplicate points
		admin can create a path by connecting point and put them in one timeline
		multiple paths can be assigned to one type and the paths will be picked to make them closer to there families
		

	normal users:
		normal user can sign in, and it needs an email, a new password, and there id or there sons id
		they will be assigned a path that came clothist to there sons/parents on the graduation day
		they will only see what they currently have to do (action/path)
		if they encounter a special point(node) they must click next to join the queue 
		users must login before the graduation start
		users will get emails by all updates and actions they must take
	police:
		control the special nodes(points) like queue



TECHNICAL-USE-CASES:
	should create an graph of the paths, each node gets capacity
	the app should wait until all users and logined there data, then assign each user there paths based on availble one while keeping care of capacity
	and to make it closer to son/family nodes based on time



CLASS-DIAGRAMS:

	base rule: every class below is fed from JSON. the seed files are stations.json (11 stations + ceremony meta + gates
	and exits) and mock_graduates.json (151 graduates). admin-created entities (roles, points, actions, timelines, paths)
	are stored in data/*.json in the same shape, so nothing is hardcoded and swapping the JSON re-themes the app with no
	code edit.

	ROLES (least privilege: nobody inherits from Admin):
		Role (abstract)              id, type, color, permissions[], can(action)
			AdminRole                extends Role, adds createRole / createPoint / createAction / createTimeline / createPath
			VisitorRole              extends Role, adds assignedPaths[], currentStation
				GraduateRole         extends VisitorRole, wraps one record of mock_graduates.json
				                     graduate_id, student_id, college_code, degree, seat_zone, seat_row, seat_number,
				                     stadium_gate, stadium_exit, gathering_point, march_group, college_order_in_march
				GuestRole            extends VisitorRole, host_graduate_id, guest_tickets, gate (west = families, north = individuals)
			PoliceRole               extends Role, openQueue(pointId) / nextInQueue(pointId) on QueuePoint only

	DOMAIN:
		Station        id, order, phase, title, question, opens_at, closes_at, summary, steps[], male, female,
		               next_deadline, links[], source          <- read straight from stations.json, never admin-created
		Stadium        gates[], exits[], seatZones[]            <- stations.json meta + seating plan V5
		Timeline       id, role_type, name, actions[]           <- seeded from Station.phase, admin can extend
		Action         id, timeline_id, at, message, station_id, channel(app|email)   <- shown in app + emailed
		Point          id, name, kind, capacity, coords, college_code?, gate_id?, queue=false
			QueuePoint extends Point, queue=true, current_turn, next()
		Path           id, points[], timeline_id                <- a chain of Points that belongs to one Timeline
		PathAssignment path_id, user_id, started_at             <- written by the capacity-aware assigner

	DATA LAYER (every class gets its data here, no component reads a file directly):
		DataStore (abstract)      load(file), save(file), validate(schema)
			GraduateStore         -> mock_graduates.json
			StationStore          -> stations.json            (read-only, this is what the judges edit)
			FacilityStore         -> stadium gates, exits, seat zones, parking categories, bus lines
			TimelineStore         -> data/timelines.json      (seeded from stations.json phases)
			ActionStore           -> data/actions.json
			PointStore            -> data/points.json
			PathStore             -> data/paths.json
			RoleStore             -> data/roles.json          (seeded with the 4 role types + their colors)

	WIRING:
		- StationStore reads the file on request, so editing a date or a college in stations.json changes the site with no code edit
		- GraduateRole is built by joining GraduateStore record with Stadium seat zone and Station windows
		- the app opens on the Station where now() (Asia/Riyadh) falls between opens_at and closes_at
		- QueuePoint is the only class the PoliceRole may mutate, AdminRole may mutate all of them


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
