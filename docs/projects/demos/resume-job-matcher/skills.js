// Skill dictionary. One skill per line:  Name | alias | alias  > implied skill, implied skill  @family
//  =Alias   match with exact capitals only (Go, R, Excel are also ordinary words)
//  >        having this skill also proves these ("PostgreSQL" proves "SQL")
//  @family  skills in one family are close relatives, worth part credit for each other
(function (root) {
  const TEXT = `
Python | python3
R | =RStudio | =R(?! ?&|')
SQL | t-sql | pl/sql | tsql | plsql
Java @oop
JavaScript | =JS | ecmascript
TypeScript > JavaScript
C++ | cpp @oop
C# | c-sharp | csharp > .NET @oop
.NET | dotnet | asp.net | .net core
Go | golang | =Go(?! (?:to|above|the|beyond|for|live|get|and))
Rust | =Rust
Scala
Kotlin @mobile
Swift | =Swift @mobile
PHP
Ruby | ruby on rails | =Rails
MATLAB
SAS | =SAS @stats
SPSS @stats
Stata | =Stata @stats
VBA | vb scripting | visual basic
Bash | shell script(?:s|ing)? | unix shell
Linux | unix | red hat | ubuntu
HTML | html5
CSS | css3 | sass | tailwind
React | react.js | reactjs > JavaScript @frontend
Angular | angularjs > JavaScript @frontend
Vue | vue.js | vuejs > JavaScript @frontend
Next.js | nextjs > React, JavaScript
Node.js | nodejs | =Node > JavaScript @backend
Django > Python @backend
Flask > Python @backend
FastAPI > Python @backend
Spring | =Spring | spring boot > Java @backend
REST APIs | rest(?:ful)? (?:api|web|service)s? | restful | api development | apis?
GraphQL
Microservices | micro-services
PostgreSQL | postgres > SQL, Relational databases @rdb
MySQL | mariadb > SQL, Relational databases @rdb
SQL Server | mssql | ms sql | microsoft sql server > SQL, Relational databases @rdb
Oracle Database | oracle (?:db|database|11g|12c|19c) > SQL, Relational databases @rdb
Relational databases | relational database(?: management system)?s? | rdbms
MongoDB > NoSQL @nosql
DynamoDB > NoSQL @nosql
Cassandra > NoSQL @nosql
Redis > NoSQL @nosql
NoSQL | no-sql
Elasticsearch | opensearch
Vector databases | vector (?:db|database|store|search)s? | pinecone | faiss | weaviate | chroma(?:db)? | pgvector | qdrant | milvus
Snowflake > SQL, Data warehousing @warehouse
BigQuery > SQL, GCP, Data warehousing @warehouse
Redshift > SQL, AWS, Data warehousing @warehouse
Databricks > Spark @warehouse
Spark | apache spark | pyspark
Hadoop | hdfs | hive
Kafka | apache kafka
Airflow | apache airflow @orchestration
Dagster @orchestration
Prefect | =Prefect @orchestration
dbt > SQL
ETL | elt | data pipelines? | ssis | informatica | talend
Data warehousing | data warehous(?:e|es|ing) | star[- ]schemas?
Data modelling | data model(?:l?ing|s)?
Data governance | data quality
Pandas > Python
NumPy > Python
Data visualisation | data visuali[sz]ations? | dashboards? | dashboarding
Power BI | powerbi > Data visualisation @bi
Tableau > Data visualisation @bi
Looker | looker studio > Data visualisation @bi
Qlik | qlikview | qlik sense > Data visualisation @bi
Excel | microsoft excel | ms excel | =Excel(?! (?:at|in|as)\\b) | pivot tables?
Microsoft Office | ms office | microsoft 365 | office 365 | office suite > Excel
Google Workspace | g suite
Statistics | statistical (?:analysis|model(?:l?ing|s)|methods?|techniques?) | hypothesis testing | regression analysis
A/B testing | a/b tests? | split testing | experimentation
Machine learning | =ML | predictive model(?:l?ing|s)
Deep learning | neural networks? > Machine learning
PyTorch > Deep learning, Machine learning, Python @dl
TensorFlow | keras > Deep learning, Machine learning, Python @dl
JAX | =JAX > Deep learning, Machine learning, Python @dl
scikit-learn | sklearn | scikit learn > Machine learning, Python
Gradient boosting | xgboost | lightgbm | catboost > Machine learning
NLP | natural language processing | text classification > Machine learning
Computer vision | opencv | image recognition | object detection > Machine learning
Forecasting | time[- ]series
Recommender systems | recommend(?:er|ation) (?:system|engine)s?
LLMs | =LLM | large language models? | gpt-?[345][\\w.]* | openai | anthropic | =Claude
Generative AI | gen(?:erative)?[- ]?ai
RAG | =RAG | retrieval[- ]augmented(?: generation)? > LLMs, Generative AI
AI agents | ai agents? | agentic | multi-agent > LLMs
Prompt engineering | prompt design > LLMs
LangChain | langgraph | llamaindex > LLMs
Fine-tuning | fine[- ]tun(?:e|ed|ing) | lora | qlora
Hugging Face | huggingface
MLOps | ml ops | mlflow | kubeflow | model monitoring | model deployment
AWS | amazon web services | ec2 | s3 | sagemaker | aws lambda > Cloud platforms @cloud
Azure | microsoft azure > Cloud platforms @cloud
GCP | google cloud(?: platform)? | vertex ai > Cloud platforms @cloud
Cloud platforms | cloud (?:platform|service|computing|infrastructure|provider)s?
Docker | containeri[sz]ation @containers
Kubernetes | k8s | eks | aks | gke > Docker @containers
Terraform > Infrastructure as code
Infrastructure as code | cloudformation | pulumi | iac
Ansible
CI/CD | ci ?/ ?cd | continuous integration | continuous delivery | jenkins | github actions | gitlab ci | circleci
DevOps
Git | github | gitlab | bitbucket | version control
Observability | prometheus | grafana | datadog | splunk | new relic
Automated testing | unit test(?:s|ing)? | test automation | selenium | cypress | playwright | pytest | jest
Cybersecurity | cyber ?security | information security | infosec | penetration testing | siem
Networking | tcp/ip | cisco | ccna | firewalls?
Active Directory
Agile | scrum | kanban | sprints?
Jira | confluence
SDLC | software development life ?cycle
Project management | pmp | prince2 | project manager | project planning
Product management | product manager | product owner | product roadmap
Business analysis | business analyst | requirements gathering
Stakeholder management | stakeholder (?:engagement|relationship|communication)s?
Salesforce @crm
HubSpot @crm
Microsoft Dynamics | dynamics 365 @crm
CRM | customer relationship management
SAP | =SAP @erp
NetSuite @erp
Oracle ERP | oracle (?:financials|fusion|e-business suite|ebs|cloud) @erp
ERP | enterprise resource planning
Workday | =Workday @erp
ServiceNow
SharePoint
Accounting | general ledger | journal entries | bookkeeping
Accounts payable | =AP
Accounts receivable | =AR
Reconciliation | reconciliations | reconciling
Financial reporting | financial statements?
Financial modelling | financial model(?:l?ing|s)?
Budgeting | budgets? | budget management
Auditing | internal audit | external audit | audits?
Tax | tax returns? | taxation | gst
Payroll
GAAP | us gaap
IFRS | nz ifrs
CPA | certified public accountant @accountant
Chartered accountant | chartered accountant | ca anz | cma @accountant
Xero @ledger
QuickBooks @ledger
MYOB @ledger
Digital marketing | online marketing
SEO | search engine optimi[sz]ation | =SEM
Google Analytics | ga4
Google Ads | adwords | ppc
Social media | social media marketing | instagram | facebook
Content writing | copywriting | content creation
Figma @design
Sketch | =Sketch @design
Adobe Creative Suite | adobe creative (?:suite|cloud) | photoshop | illustrator | indesign
UX design | user experience | ux | ui/ux | wireframes? | wireframing | usability testing
Recruitment | recruiting | talent acquisition
Customer service | customer support | customer care
Sales | =Sales | business development | account management | lead generation
Inventory management | inventory control | stock control
Supply chain | logistics | procurement
AutoCAD @cad
SolidWorks @cad
Revit @cad
CAD | computer[- ]aided design
PLC | plcs | scada
Electrical wiring | wiring | electrical installations?
Electrical schematics | schematics | wiring diagrams?
Welding | welder
Machining | cnc | lathe
HVAC
Forklift | forklift (?:licen[cs]e|operator)
Health and safety | osha | workplace safety | health & safety | safety regulations | safety protocols
Quality assurance | quality control | iso 9001 | qa/qc
Lean | =Lean | six sigma | lean manufacturing | kaizen
Patient care | patient assessment | bedside care
Nursing | registered nurse | =RN
Electronic health records | ehr | emr systems? | ehr/emr | epic systems
Medication administration
First aid | cpr | bls | first aid certificate
Mentoring | mentored | coaching | coached | train(?:ed|ing)? (?:new |junior )?(?:staff|caregivers|employees|team members|colleagues)
Teaching | teacher | taught | tutoring | lesson plans? | lesson planning | classroom management
`;
  const esc = (s) => /[(\\?]/.test(s) ? s : s.replace(/[.+*^${}()|[\]\\/]/g, '\\$&').replace(/ /g, '[ -]?');
  const wrap = (p) => `(?<![A-Za-z0-9+#])(?:${p})(?![A-Za-z0-9+#]|\\.[a-z]{2,3}\\b)`;
  const SKILLS = TEXT.trim().split('\n').map((line) => {
    let family = null, implies = [];
    line = line.replace(/\s@(\w+)\s*$/, (_, f) => { family = f; return ''; });
    line = line.replace(/\s>\s(.+)$/, (_, i) => { implies = i.split(',').map((x) => x.trim()); return ''; });
    const [name, ...aliases] = line.split(' | ').map((x) => x.trim());
    const exact = aliases.filter((a) => a[0] === '=').map((a) => a.slice(1));
    const loose = aliases.filter((a) => a[0] !== '=');
    // A name that also appears as an exact alias must not match loosely.
    if (!exact.some((a) => a === name || a.startsWith(name + '('))) loose.unshift(name);
    return {
      name, family, implies,
      loose: loose.length ? new RegExp(wrap(loose.map(esc).join('|')), 'gi') : null,
      exact: exact.length ? new RegExp(wrap(exact.map(esc).join('|')), 'g') : null,
    };
  });
  const api = { SKILLS, byName: new Map(SKILLS.map((s) => [s.name, s])) };
  if (typeof module !== 'undefined') module.exports = api; else root.Skills = api;
})(typeof self !== 'undefined' ? self : this);
