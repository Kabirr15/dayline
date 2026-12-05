# Backend Learning Guide

Each row gives you an analogy, a concrete example to locate in your code, and a question you can practice with your team lead.

| Concept | Analogy, purpose, and code example | Team lead question |
| --- | --- | --- |
| Node.js | A kitchen dispatcher coordinates work while ovens run. Node handles async I/O while PostgreSQL works. See await in TasksService.getOne in src/tasks/tasks.service.ts. | Why await a database query? It yields while PostgreSQL responds and resumes with the result. |
| TypeScript | An order form catches missing fields before it reaches the kitchen. In src/tasks/tasks.service.ts, Promise<Task[]> describes the async return shape and catches mistakes at build time. | Does TypeScript validate JSON? No. Runtime validation comes from DTO decorators and pipes. |
| NestJS | A restaurant floor plan gives each team a station. In src/main.ts, NestFactory.create(AppModule) builds the application from its modules. | Where does HTTP setup happen? configureApp is called by the bootstrap and e2e test. |
| Controllers, services, modules | A waiter takes orders, a cook prepares them, and a kitchen groups staff. TasksController maps routes, TasksService applies ownership rules, and TasksModule wires both together. | Why keep queries out of the controller? Services can implement and test the same rules independently of HTTP. |
| Dependency injection | The kitchen supplies tools to the cook. InjectRepository(Task) in TasksService asks Nest for the repository. | How can a test avoid PostgreSQL? Supply a mock repository, as in tasks.service.spec.ts. |
| REST | A library catalog uses a stable item number. GET /tasks/:id reads, POST /tasks creates, PATCH changes supplied fields, and DELETE removes. See tasks.controller.ts. | Why is creation 201? The request created a new resource. |
| DTOs and pipes | A receptionist checks the form before it is filed. CreateTaskDto constrains title and configureApp sets forbidNonWhitelisted. | Why use ValidateIf for optional fields? Omission is allowed and explicit null still reaches the validator. |
| PostgreSQL | A ledger links each transaction to an account. The tasks table has a foreign key to users in the owner migration. | What stops orphaned tasks? A required ownerId and the foreign-key constraint. |
| ORM and TypeORM | A translator maps TypeScript objects to rows. database-options.ts registers Task and User. | Does the ORM replace SQL knowledge? No. You still choose constraints, indexes, and query predicates. |
| Entities and repositories | An entity is a shelf label and a repository is the clerk who retrieves matching items. Task uses @Column and TasksService calls findOneBy({ id, ownerId }). | Where is ownership enforced? In the service query predicates for reads and mutations. |
| Migrations | Numbered renovation instructions change a building reproducibly. The migration classes create tasks, then users and owner constraints. | Why disable synchronize? Schema changes should be reviewable and run explicitly in each environment. |
| One-to-many and many-to-one | One folder holds many receipts. User.tasks is OneToMany and Task.owner is ManyToOne. | Which table stores the foreign key? tasks stores ownerId, so several tasks can reference one user. |
| Password hashing | A tamper-resistant fingerprint checks a match. auth/password.ts uses scrypt, a random salt, and timingSafeEqual. | Why salt each hash? Equal passwords produce different stored hashes. |
| JWT | A signed visitor badge proves who issued it and when it expires. AuthService signs a token with sub set to the user's ID. | Is a JWT encrypted? This JWT is signed. Its payload must contain no secrets. |
| Guards and authorization | A badge check grants entry and the filing clerk only hands over your folder. JwtAuthGuard verifies the token and TasksService adds ownerId to database operations. | Why return 404 for another user's task? It avoids revealing the existence of a private record. |
| Environment variables | Settings are knobs outside the machine. environment.ts checks port, database URL, JWT settings, and CORS origins at startup. | Why commit .env.example? It shows the expected settings without saving credentials. |
| CORS | A receptionist admits browser requests from approved offices. configureApp passes CORS_ORIGINS to enableCors. | Does CORS replace JWT? No. It is a browser policy, and API access still requires authorization. |
| Unit and e2e testing | Check a lock on the bench, then check it on the installed door. tasks.service.spec.ts uses a mock; app.e2e-spec.ts sends HTTP through Nest into isolated PostgreSQL. | Why use a dedicated test database? Tests insert and delete data and must be isolated from real users. |
| Git branches and PRs | Separate review folders let reviewers see one topic at a time. The validation, persistence, auth, and CI branches build in order. | Why retarget a stacked PR after its parent merges? Its changes can then be reviewed against the updated main. |
| GitHub Actions | An automated checklist runs on each proposed change. backend-ci.yml starts PostgreSQL, runs migrations, lint, build, and tests. | Why npm ci? It installs the lockfile versions and rejects an out-of-sync manifest. |

## Authenticated task creation

1. The client sends POST /tasks with JSON and the access token in Authorization.
2. Nest runs JwtAuthGuard before route pipes. The guard verifies the signature and expiration, checks the numeric subject, and loads the account.
3. The global ValidationPipe validates the CreateTaskDto. It rejects unknown keys such as ownerId, invalid title and completed values, and nulls.
4. TasksController.create gets the account through CurrentUser and sends user.id and the validated values to TasksService.
5. TasksService sets completed to false if omitted and saves the task with the authenticated owner ID. PostgreSQL generates the ID and timestamps and enforces the owner foreign key.
6. The repository returns the saved row. Nest sends HTTP 201 with the task JSON. A later update or delete must match both the ID and the authenticated owner in a single database statement.
