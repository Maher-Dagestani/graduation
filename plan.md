the GOAL: 
	create an website for kfupm graduates and everyone who will attend the graduation day. 

SOURCES (original competition docs): extra-sources/ - KFUPM graduation technical-track guide plus its attachments (seating plan V5, stadium gates map, march route and line-up, vehicles and buses plans, mock graduates and stations data).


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
