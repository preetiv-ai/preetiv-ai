/* Skills data: 14 domains, all completed. Edit this list to add or remove skills. */
const SKILL_DOMAINS = [
 {
  "id": "00",
  "name": "Core Python & Language Mastery",
  "cats": [
   {
    "name": "Language fundamentals",
    "items": [
     "Syntax, data types, control flow, comprehensions",
     "OOP — classes, inheritance, composition, mixins, metaclasses",
     "Functional patterns — closures, decorators, functools, generators/iterators",
     "Context managers (with, contextlib)",
     "Type hints & static typing (typing, mypy, pyright)",
     "Error handling & custom exception hierarchies",
     "dataclasses, attrs, pydantic for structured data",
     "Async programming — asyncio, async/await, event loops, aiohttp",
     "Concurrency — threading, multiprocessing, GIL implications, concurrent.futures",
     "Memory model — references, garbage collection, __slots__"
    ]
   },
   {
    "name": "Packaging & environment",
    "items": [
     "Virtual environments (venv, poetry, uv, pipenv)",
     "Packaging & distribution (pyproject.toml, setuptools, PyPI)",
     "Dependency management & lockfiles",
     "Version management (pyenv)"
    ]
   },
   {
    "name": "Tooling & code quality",
    "items": [
     "Linting/formatting — ruff, black, flake8, isort",
     "Debugging — pdb, ipdb, IDE debuggers, profiling (cProfile, py-spy)",
     "Performance — Cython, numba, PyPy, vectorization mindset",
     "Logging (logging module, structured logging)",
     "Documentation — docstrings, Sphinx, mkdocs",
     "Git — branching, rebasing, merging; GitHub/GitLab/Bitbucket",
     "IDEs — PyCharm, VS Code"
    ]
   },
   {
    "name": "Design & engineering practice",
    "items": [
     "Design patterns (creational, structural, behavioral)",
     "Clean Architecture / Hexagonal / Domain-Driven Design",
     "SOLID principles",
     "Data structures & algorithms"
    ]
   },
   {
    "name": "Polyglot exposure",
    "items": [
     "Adjacent languages — Java, Rust, Go, JS/TypeScript"
    ]
   }
  ]
 },
 {
  "id": "01",
  "name": "Web Development",
  "cats": [
   {
    "name": "Backend frameworks",
    "items": [
     "Django + Django REST Framework",
     "Flask",
     "FastAPI",
     "Starlette / ASGI fundamentals",
     "Tornado"
    ]
   },
   {
    "name": "API design",
    "items": [
     "REST API design & best practices",
     "GraphQL (strawberry, graphene, Ariadne)",
     "gRPC & Protocol Buffers",
     "WebSockets & real-time APIs",
     "API versioning, pagination, rate limiting",
     "OpenAPI/Swagger documentation",
     "Authentication & authorization — OAuth2, JWT, session-based, API keys"
    ]
   },
   {
    "name": "Web fundamentals",
    "items": [
     "HTTP protocol deep-dive",
     "HTML/CSS/JS basics",
     "Jinja2 / templating engines",
     "CORS, CSRF, and web security headers",
     "React & modern JS/TypeScript fundamentals"
    ]
   },
   {
    "name": "Caching, queues & background work",
    "items": [
     "Redis (caching, pub/sub, session store)",
     "Celery / RQ / Dramatiq for background tasks",
     "Message brokers — RabbitMQ, Kafka"
    ]
   },
   {
    "name": "Serving & deployment",
    "items": [
     "WSGI/ASGI servers — Gunicorn, Uvicorn, Hypercorn",
     "Reverse proxies — Nginx, Traefik",
     "Static file & media handling, CDNs"
    ]
   }
  ]
 },
 {
  "id": "02",
  "name": "Data Science & Analytics",
  "cats": [
   {
    "name": "Core libraries",
    "items": [
     "NumPy — array computing, vectorization",
     "Pandas — data wrangling, cleaning, transformation",
     "Matplotlib / Seaborn / Plotly",
     "SciPy",
     "Statsmodels"
    ]
   },
   {
    "name": "Data engineering",
    "items": [
     "ETL/ELT pipeline design",
     "PySpark",
     "Apache Airflow / Dagster / Prefect",
     "Data quality & validation (great_expectations)",
     "SQL, NoSQL, APIs, flat files as sources",
     "Data warehousing — star schema, fact/dim tables",
     "Cloud warehouses — BigQuery, Redshift, Snowflake",
     "Databricks",
     "Data governance & cataloging practices"
    ]
   },
   {
    "name": "Analysis & statistics",
    "items": [
     "Exploratory data analysis (EDA)",
     "Hypothesis testing & experiment design (A/B testing)",
     "Statistical inference & probability",
     "Time-series analysis"
    ]
   },
   {
    "name": "Notebooks & reporting",
    "items": [
     "Jupyter Notebook / JupyterLab workflows",
     "Reproducible analysis (papermill, nbconvert)",
     "BI/dashboarding — Streamlit, Dash, Power BI/Tableau/Kibana"
    ]
   }
  ]
 },
 {
  "id": "03",
  "name": "Databases",
  "cats": [
   {
    "name": "Relational",
    "items": [
     "SQL fundamentals — joins, subqueries, window functions, CTEs",
     "PostgreSQL (JSONB, partitioning, extensions)",
     "MySQL",
     "SQLite",
     "Query optimization, indexing, EXPLAIN plans",
     "Stored procedures, triggers, functions"
    ]
   },
   {
    "name": "NoSQL & alternative stores",
    "items": [
     "MongoDB",
     "Redis",
     "Cassandra / ScyllaDB",
     "Elasticsearch / OpenSearch",
     "InfluxDB",
     "Neo4j",
     "Azure Cosmos DB",
     "Vector databases — Pinecone, Weaviate, Chroma, pgvector"
    ]
   },
   {
    "name": "Python data-access layer",
    "items": [
     "ORMs — SQLAlchemy, Django ORM, Tortoise ORM",
     "Async DB drivers — asyncpg, motor",
     "Database migrations — Alembic, Django migrations",
     "Connection pooling & transaction management"
    ]
   },
   {
    "name": "Database design",
    "items": [
     "Normalization / denormalization trade-offs",
     "Schema design for scale",
     "Sharding, replication, partitioning",
     "Backup, recovery & disaster-recovery planning"
    ]
   }
  ]
 },
 {
  "id": "04",
  "name": "Software Architecture & Design",
  "cats": [
   {
    "name": "Architectural styles",
    "items": [
     "Monolith vs. microservices trade-offs",
     "Microservice architecture — service boundaries, decomposition",
     "Event-driven architecture",
     "Serverless architecture (FaaS)",
     "Clean / Hexagonal / Onion Architecture",
     "Domain-Driven Design (DDD)",
     "CQRS & Event Sourcing"
    ]
   },
   {
    "name": "Distributed systems",
    "items": [
     "Service-to-service communication (sync vs async)",
     "API Gateways (Kong, Apigee, AWS/Azure)",
     "Service mesh (Istio, Linkerd)",
     "Service discovery — Consul, Zookeeper, Eureka",
     "Consistency models, CAP theorem trade-offs",
     "Idempotency, retries, circuit breakers, backpressure"
    ]
   },
   {
    "name": "Scalability & reliability",
    "items": [
     "Horizontal vs vertical scaling",
     "Caching strategies (write-through, write-behind, invalidation)",
     "Load balancing strategies",
     "Fault tolerance & graceful degradation",
     "SLAs, SLOs, and observability-driven design",
     "Real-time / low-latency system design patterns"
    ]
   },
   {
    "name": "Design patterns",
    "items": [
     "Creational (Factory, Builder, Singleton)",
     "Structural (Adapter, Decorator, Facade)",
     "Behavioral (Strategy, Observer, Command)"
    ]
   },
   {
    "name": "Enterprise architecture & modeling",
    "items": [
     "TOGAF (certification), ITIL Foundation",
     "Sparx EA, ArchiMate, UML"
    ]
   }
  ]
 },
 {
  "id": "05",
  "name": "AI & Machine Learning",
  "cats": [
   {
    "name": "Foundations",
    "items": [
     "Linear algebra, calculus & probability for ML",
     "Classical ML — regression, classification, clustering, trees, SVMs",
     "Feature engineering & selection",
     "Model evaluation — cross-validation, metrics, bias/variance",
     "scikit-learn workflow (pipelines, GridSearchCV)"
    ]
   },
   {
    "name": "Deep learning",
    "items": [
     "Neural network fundamentals — backprop, optimizers, loss functions",
     "PyTorch",
     "TensorFlow / Keras",
     "CNNs, RNNs/LSTMs, Transformers (attention)",
     "Model training at scale — mixed precision, distributed training"
    ]
   },
   {
    "name": "Generative AI & LLMs",
    "items": [
     "Prompt engineering",
     "Retrieval-Augmented Generation (RAG) — vector search, embeddings, chunking",
     "LLM orchestration frameworks — LangChain, LlamaIndex",
     "Agentic frameworks — tool use, multi-agent (Claude Agent SDK, AutoGen)",
     "Model Context Protocol (MCP)",
     "Fine-tuning & LoRA/PEFT techniques",
     "Foundation model APIs (Anthropic, OpenAI, Hugging Face)"
    ]
   },
   {
    "name": "Computer vision",
    "items": [
     "OpenCV — image processing fundamentals",
     "Object detection/segmentation (YOLO, Detectron2)",
     "Image classification & transfer learning"
    ]
   },
   {
    "name": "NLP",
    "items": [
     "Text preprocessing & tokenization",
     "spaCy / NLTK",
     "Hugging Face Transformers ecosystem",
     "Embeddings & semantic search"
    ]
   },
   {
    "name": "MLOps & productionization",
    "items": [
     "Experiment tracking — MLflow, Weights & Biases",
     "Model serving — TorchServe, TF Serving, FastAPI inference",
     "Cloud ML platforms — Vertex AI, SageMaker, Azure ML",
     "Model monitoring, drift detection & retraining",
     "Data/feature stores (Feast)",
     "Vector databases for AI (Pinecone, Weaviate, pgvector)"
    ]
   }
  ]
 },
 {
  "id": "06",
  "name": "Robotics",
  "cats": [
   {
    "name": "Core frameworks",
    "items": [
     "ROS / ROS 2 — nodes, topics, services, actions",
     "Gazebo / Ignition simulation",
     "MoveIt — motion planning",
     "micro-ROS for embedded devices"
    ]
   },
   {
    "name": "Perception",
    "items": [
     "Computer vision for robotics (OpenCV, depth cameras)",
     "SLAM (Simultaneous Localization and Mapping)",
     "Sensor fusion — IMU, LiDAR, cameras, GPS/GNSS",
     "Point cloud processing (PCL, Open3D)"
    ]
   },
   {
    "name": "Control & motion",
    "items": [
     "Kinematics & dynamics",
     "PID & control theory fundamentals",
     "Path planning algorithms (A*, RRT, Dijkstra)",
     "Reinforcement learning for control (Gymnasium, Stable-Baselines3)"
    ]
   },
   {
    "name": "Hardware & embedded integration",
    "items": [
     "Microcontroller programming (Raspberry Pi, Arduino via pyserial)",
     "GPIO / serial / I2C / SPI communication from Python",
     "Real-time constraints & embedded Linux basics",
     "CAN bus / industrial protocols (Modbus, OPC-UA)"
    ]
   },
   {
    "name": "Simulation & digital twins",
    "items": [
     "PyBullet / MuJoCo for physics simulation",
     "Digital twin concepts for industrial automation"
    ]
   }
  ]
 },
 {
  "id": "07",
  "name": "Automation & Scripting",
  "cats": [
   {
    "name": "General scripting",
    "items": [
     "Shell/Unix scripting fluency alongside Python",
     "File system automation & batch processing",
     "Scheduling — cron, APScheduler, Task Scheduler",
     "Regular expressions (re, regex)"
    ]
   },
   {
    "name": "Web & data automation",
    "items": [
     "Web scraping — requests, BeautifulSoup, Scrapy, Selenium, Playwright",
     "Browser automation for RPA-style tasks",
     "API-driven automation & integration scripts",
     "Data extraction/transformation pipelines"
    ]
   },
   {
    "name": "Test & QA automation",
    "items": [
     "Robot Framework",
     "Selenium/Playwright for UI automation",
     "API automation with requests/httpx + pytest",
     "SDET-style reusable automation frameworks"
    ]
   },
   {
    "name": "Infrastructure automation",
    "items": [
     "Ansible, AWX/Ansible Tower for scaled management",
     "Infrastructure as Code — Terraform (python-terraform)",
     "CI/CD pipeline scripting (Jenkins, GitHub Actions, GitLab CI)",
     "Build tool scripting (Make, Bazel basics)"
    ]
   },
   {
    "name": "RPA (Robotic Process Automation)",
    "items": [
     "RPA concepts & tools (UiPath, Automation Anywhere)",
     "Document processing automation (OCR, PDF)",
     "Email/Excel/Office automation (openpyxl, win32com)"
    ]
   },
   {
    "name": "GUI automation",
    "items": [
     "Desktop automation — pyautogui, pywinauto"
    ]
   },
   {
    "name": "Low-code / internal tools",
    "items": [
     "Low-code/no-code app builders — Retool"
    ]
   }
  ]
 },
 {
  "id": "08",
  "name": "DevOps & Cloud",
  "cats": [
   {
    "name": "Containers & orchestration",
    "items": [
     "Docker — images, multi-stage builds, Compose",
     "Kubernetes — pods, deployments, services, Helm charts",
     "Container registries — ECR, ACR, JFrog Artifactory",
     "Service mesh — Istio, Nginx Ingress"
    ]
   },
   {
    "name": "Cloud platforms",
    "items": [
     "AWS (EC2, S3, RDS, DynamoDB, Lambda, EKS, SageMaker, IAM)",
     "Google Cloud (GKE, BigQuery, Vertex AI, Cloud Functions)",
     "Azure (AKS, Azure ML, Functions, Event Hubs, Cosmos DB)",
     "Multi-cloud/hybrid-cloud management concepts"
    ]
   },
   {
    "name": "Infrastructure as Code",
    "items": [
     "Terraform",
     "Ansible",
     "CloudFormation / Pulumi"
    ]
   },
   {
    "name": "CI/CD",
    "items": [
     "Jenkins pipelines",
     "GitHub Actions / GitLab CI / Bitbucket Pipelines",
     "ArgoCD (GitOps)",
     "SonarQube for code quality gates",
     "Building end-to-end CI/CD for automated deployment"
    ]
   },
   {
    "name": "Observability",
    "items": [
     "Prometheus + Grafana",
     "Logging pipelines (ELK/EFK stack)",
     "Distributed tracing (OpenTelemetry, Jaeger)",
     "Alerting & incident response basics"
    ]
   },
   {
    "name": "Platform & networking",
    "items": [
     "Linux administration fundamentals",
     "Networking basics — DNS, DHCP, IPAM, load balancers",
     "VMware/virtualization concepts (vSphere, ESXi)",
     "OpenStack fundamentals"
    ]
   }
  ]
 },
 {
  "id": "09",
  "name": "Security",
  "cats": [
   {
    "name": "Application security",
    "items": [
     "OWASP Top 10 awareness (injection, XSS, CSRF, broken auth)",
     "Secure coding practices in Python",
     "Dependency vulnerability scanning (pip-audit, safety, Snyk)",
     "Secrets management (Vault, AWS Secrets Manager)",
     "Data masking & anonymization for test/dev environments"
    ]
   },
   {
    "name": "Auth & identity",
    "items": [
     "OAuth2 / OpenID Connect",
     "JWT — signing, validation, refresh strategies",
     "SSO concepts, Keycloak",
     "Role-based access control (RBAC) / policy engines (OPA)"
    ]
   },
   {
    "name": "Infrastructure & network security",
    "items": [
     "TLS/SSL fundamentals",
     "Firewalls, VPNs, network segmentation basics",
     "Kubernetes security (RBAC, network policies, pod security)",
     "Cloud IAM best practices"
    ]
   },
   {
    "name": "Security testing",
    "items": [
     "Static analysis (Bandit for Python)",
     "Penetration-testing fundamentals (ethical hacking basics)",
     "Automated security scanning in CI/CD (DevSecOps)"
    ]
   },
   {
    "name": "Cryptography basics",
    "items": [
     "Hashing vs encryption, symmetric vs asymmetric",
     "Using cryptography/pyca library correctly"
    ]
   }
  ]
 },
 {
  "id": "10",
  "name": "Testing & QA",
  "cats": [
   {
    "name": "Testing methodology",
    "items": [
     "Test-Driven Development (TDD)",
     "Behavior-Driven Development — behave, pytest-bdd",
     "Unit vs integration vs end-to-end testing strategy",
     "Acceptance testing"
    ]
   },
   {
    "name": "Python testing tools",
    "items": [
     "pytest — fixtures, parametrization, plugins",
     "unittest (standard library)",
     "Mocking & patching (unittest.mock, pytest-mock)",
     "Coverage measurement (coverage.py)",
     "Property-based testing (hypothesis)"
    ]
   },
   {
    "name": "Automation & performance",
    "items": [
     "Robot Framework",
     "Selenium / Playwright for UI testing",
     "API testing (requests, httpx, Postman/Newman)",
     "Load & performance testing (Locust, k6)"
    ]
   },
   {
    "name": "Quality practice",
    "items": [
     "Code review best practices",
     "Refactoring techniques & code smells",
     "Continuous testing in CI/CD pipelines",
     "Test data management & fixtures"
    ]
   }
  ]
 },
 {
  "id": "11",
  "name": "GUI, Desktop & Game Development",
  "cats": [
   {
    "name": "Desktop GUI",
    "items": [
     "Tkinter (standard library)",
     "PyQt / PySide",
     "Kivy (cross-platform, touch-friendly)",
     "wxPython"
    ]
   },
   {
    "name": "Packaging desktop apps",
    "items": [
     "PyInstaller / cx_Freeze for distributables",
     "Cross-platform packaging considerations"
    ]
   },
   {
    "name": "Game development",
    "items": [
     "Pygame — 2D game fundamentals",
     "Panda3D — 3D engine",
     "Godot with GDScript/Python-like bindings",
     "Game loop, physics, collision detection basics"
    ]
   }
  ]
 },
 {
  "id": "12",
  "name": "Networking & Distributed Systems",
  "cats": [
   {
    "name": "Networking fundamentals",
    "items": [
     "TCP/IP, UDP, sockets programming (socket module)",
     "HTTP/HTTPS protocol internals",
     "DNS, DHCP, IPAM concepts",
     "Network automation (Netmiko, NAPALM, pyATS)"
    ]
   },
   {
    "name": "Messaging & streaming",
    "items": [
     "Kafka — producers, consumers, topics, partitions",
     "RabbitMQ / AMQP",
     "MQTT (IoT messaging), device-to-cloud patterns",
     "Redis pub/sub & streams"
    ]
   },
   {
    "name": "Distributed systems concepts",
    "items": [
     "Consensus algorithms (Raft/Paxos)",
     "Distributed locking & coordination (ZooKeeper, etcd)",
     "Eventual consistency & CAP theorem",
     "Rate limiting & backpressure patterns"
    ]
   }
  ]
 },
 {
  "id": "13",
  "name": "Soft Skills & Professional Practice",
  "cats": [
   {
    "name": "Thinking & problem-solving",
    "items": [
     "Logical/analytical thinking",
     "Structured, methodical working style",
     "Attention to detail"
    ]
   },
   {
    "name": "Collaboration & communication",
    "items": [
     "Clear written & verbal communication",
     "Working effectively in Agile/Scrum/Kanban teams",
     "Cross-functional collaboration",
     "Code review etiquette & giving/receiving feedback"
    ]
   },
   {
    "name": "Self-management",
    "items": [
     "Task management — planning, prioritizing, tracking",
     "Working independently and owning delivery",
     "Estimating tasks & delivery planning",
     "Adaptability in dynamic, ambiguous environments"
    ]
   },
   {
    "name": "Growth",
    "items": [
     "Continuous learning mindset for evolving technologies",
     "Mentoring & knowledge-sharing",
     "English/business communication proficiency"
    ]
   }
  ]
 }
];
