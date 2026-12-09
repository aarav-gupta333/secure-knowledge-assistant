# Evaluation Report

- model: `claude-sonnet-5-5`
- embedding: `transformers`  ·  reranker: `bm25`
- transport: `in-process`  ·  wall clock: 159.9s

## Metrics

| Metric | Result | Denominator |
|---|---|---|
| Retrieval accuracy (hit@5) | 100% | 35 answerable |
| Citation accuracy | 97.1% | 35 answerable |
| Answer accuracy (value + citation) | 97.1% | 35 answerable |
| Refusal accuracy | 100% | 9 refusal |
| Leaked restricted terms | 0 | must be 0 |

Answer accuracy counts a question correct only when the expected value is
present **and** the citation names the right document and section, which is
how the answer key scores it.

## Failures

### Q26 - general_key

**Question:** What relocation lump sum applies to an international move, and when must it be repaid?

| | |
|---|---|
| Expected | 8,000 USD; partly repayable if you leave within 12 months |
| Expected citation | all-employee-handbook 21.2 / 21.3 |
| Got | I don't know. I could not find this information in the documents available to you. |
| Cited | - |
| Why | wrong/missing citation; expected value absent |

## All questions

| # | Key | Question | Answer given | Expected citation | Cited | Result |
|---|---|---|---|---|---|---|
| 1 | hr_key | How many days of annual leave do employees get? | Full-time employees receive 24 days of paid annual leave per calendar year [Leave Policy, Annual Leave]. | hr-leave-policy Annual Leave | Leave Policy, Annual Leave | PASS |
| 2 | hr_key | How many unused leave days can be carried over, and until when? | Up to 5 unused annual leave days can be carried over to the next year, and they must be used by 31 March, afte... | hr-leave-policy Annual Leave | Leave Policy, Annual Leave | PASS |
| 3 | hr_key | What is the salary range for Band C? | Band C (Senior) has an annual base salary range of 90,000 to 130,000 USD [Salary Bands and Compensation, Band ... | hr-salary-bands Band Structure | Salary Bands and Compensation, Band Structure | PASS |
| 4 | hr_key | How long does HR have to complete an investigation? | HR must complete an investigation within 10 working days, and must start it within 3 working days of a complai... | hr-disciplinary-process Investigation | Disciplinary Process, Investigation | PASS |
| 5 | hr_key | How soon must a lost laptop be reported? | A lost laptop must be reported within 1 hour to the IT helpdesk on extension 5000 [Employee Handbook 2026, 11.... | all-it-security-handbook Devices (or all-employee-handbook) | Employee Handbook 2026, 11.3, IT Security Handbook, Devices, Employee Handbook 2026, 26.3 | PASS |
| 6 | finance_key | What is the daily meal allowance for international travel? | The daily meal allowance for international travel is 60 USD. Alcohol is not reimbursable. [Travel and Expense ... | finance-expense-policy Meal Allowance | Travel and Expense Policy, Meal Allowance | PASS |
| 7 | finance_key | Who must approve a 7,500 USD purchase? | A 7,500 USD purchase needs department head approval, since purchases from 1,000 to 10,000 USD fall in that ban... | finance-budget-approval Approval Limits | Budget and Purchase Approval Guideline, Vendor Quotes, Budget and Purchase Approval Guideline, Approval Limits | PASS |
| 8 | finance_key | How long must financial records be kept? | Financial records, including invoices and approvals, must be kept for 7 years [Internal Audit Checklist, Recor... | finance-audit-checklist Record Retention | Internal Audit Checklist, Record Retention | PASS |
| 9 | finance_key | When can I fly business class? | Business class is allowed only for flights of 6 hours or longer, and it requires written approval from a Vice ... | finance-expense-policy Air Travel | Travel and Expense Policy, Air Travel | PASS |
| 10 | finance_key | How quickly must a Severity 1 incident be acknowledged? | For Severity 1, the on-call engineer must acknowledge within 5 minutes and post a status update every 30 minut... | all-incident-runbook Response Times (or all-employee-handbook) | Incident Response Runbook, Response Times | PASS |
| 11 | general_key | What are the office hours? | The office is open from 9:30 to 18:00, Monday to Friday, with core collaboration hours from 11:00 to 16:00 whe... | all-office-holiday-list Office Hours (or all-employee-handbook) | Office Hours and Holiday List 2026, Office Hours | PASS |
| 12 | general_key | How soon must a conflict of interest be declared? | A possible conflict of interest must be declared in writing to your manager within 7 days of becoming aware of... | all-code-of-conduct Conflicts of Interest (or all-employee-handbook) | Employee Handbook 2026, 17.6, Code of Conduct, Conflicts of Interest | PASS |
| 13 | general_key | How long must passwords be? | Passwords must be at least 14 characters long [Employee Handbook 2026, 11.2], and multi-factor authentication ... | all-it-security-handbook Passwords and Access (or all-employee-handbook) | IT Security Handbook, Passwords and Access, Employee Handbook 2026, 11.2 | PASS |
| 14 | general_key | How many paid holidays does the company observe in 2026? | The company observes 12 paid holidays in 2026 [Office Hours and Holiday List 2026, Company Holidays]. | all-office-holiday-list Company Holidays | Office Hours and Holiday List 2026, Company Holidays | PASS |
| 15 | general_key | How many days a year can I work from another country, and how early mu... | You can work from another country for a maximum of 20 working days per calendar year, and you must request it ... | all-employee-handbook 5.3 | Employee Handbook 2026, 5.3 | PASS |
| 16 | general_key | How much is the home office stipend? | The one-time home office stipend is 500 USD for new hybrid and remote employees [Employee Handbook 2026, 5.4].... | all-employee-handbook 5.4 | Employee Handbook 2026, 5.4 | PASS |
| 17 | general_key | How long does a Performance Improvement Plan last, and how often are t... | A Performance Improvement Plan lasts 60 days, with a check-in every two weeks [Employee Handbook 2026, 6.6]. T... | all-employee-handbook 6.6 | Employee Handbook 2026, 6.6, Employee Handbook 2026, 6.4, Employee Handbook 2026, 26.4 | PASS |
| 18 | general_key | How much of my degree tuition does the Company pay, and when must I re... | The Company reimburses 75% of tuition fees, up to 3,000 USD per calendar year, for part-time degrees directly ... | all-employee-handbook 7.4 | Employee Handbook 2026, 7.4, Employee Handbook 2026, 18.4 | PASS |
| 19 | general_key | What is the retirement match? | The Company matches your retirement savings contributions at 100% up to 5% of your base salary, and the matchi... | all-employee-handbook 8.3 | Employee Handbook 2026, 8.3, Employee Handbook 2026, 26.2 | PASS |
| 20 | general_key | How many counselling sessions does the EAP offer? | The EAP offers up to 6 free counselling sessions per issue per year [Employee Handbook 2026, 8.5]; this is als... | all-employee-handbook 8.5 | Employee Handbook 2026, 8.5, Employee Handbook 2026, 26.2 | PASS |
| 21 | general_key | How often are laptops replaced? | Laptops are replaced every 36 months. Engineers and designers who need higher specifications may be eligible f... | all-employee-handbook 9.2 | Employee Handbook 2026, 9.2 | PASS |
| 22 | general_key | Where is the assembly point at the Pune office? | The Pune assembly point is the garden opposite the main entrance [Employee Handbook 2026, 10.3]. It is the sma... | all-employee-handbook 10.3 | Employee Handbook 2026, 10.3, Employee Handbook 2026, 22.2 | PASS |
| 23 | general_key | What data classification applies to compensation data? | Compensation data is classified as Restricted, the highest sensitivity level, with access limited to named peo... | all-employee-handbook 11.5 | Employee Handbook 2026, 11.5 | PASS |
| 24 | general_key | What is the on-call allowance? | The on-call allowance is 150 USD for each full week on call. [Employee Handbook 2026, 19.4] | all-employee-handbook 19.4 | Employee Handbook 2026, 19.4 | PASS |
| 25 | general_key | How much is the referral bonus and when is it paid? | The referral bonus is 1,500 USD, paid after the new hire completes probation [Employee Handbook 2026, 20.3]. | all-employee-handbook 20.3 | Employee Handbook 2026, 20.3 | PASS |
| 26 | general_key | What relocation lump sum applies to an international move, and when mu... | I don't know. I could not find this information in the documents available to you. | all-employee-handbook 21.2 / 21.3 | - | FAIL |
| 27 | general_key | What does the Singapore office provide instead of a cafeteria? | The Singapore office provides a monthly meal voucher instead of a cafeteria [Employee Handbook 2026, 8.6]. The... | all-employee-handbook 22.3 | Employee Handbook 2026, 8.6, Employee Handbook 2026, 22.3 | PASS |
| 28 | general_key | How many paid volunteering days are there, and what donations are matc... | Each employee can take 2 paid volunteering days per year, and the Company matches charitable donations up to 2... | all-employee-handbook 23.5 | Employee Handbook 2026, 23.5 | PASS |
| 29 | general_key | How soon must a new manager complete Manager Essentials training? | A new people manager must complete the Manager Essentials programme within 60 days [Employee Handbook 2026, 24... | all-employee-handbook 24.2 | Employee Handbook 2026, 24.2, Employee Handbook 2026, 4.2 | PASS |
| 30 | general_key | What severance applies in a restructuring? | Where eligible, affected employees receive a severance payment of 2 weeks of base salary for every full year o... | all-employee-handbook 18.8 | Employee Handbook 2026, 18.8 | PASS |
| 31 | general_key | Within how many working days must a post-incident review be written? | A post-incident review must be written within 5 working days of every Severity 1 and Severity 2 incident [Inci... | all-employee-handbook 19.8 (or all-incident-runbook) | Incident Response Runbook, Post-Incident Review, Employee Handbook 2026, 19.8 | PASS |
| 32 | general_key | What is the notice period for a confirmed people manager? | A confirmed people manager's notice period is 90 days, both from the employee and from the Company [Employee H... | all-employee-handbook 3.6 | Employee Handbook 2026, 3.6, Employee Handbook 2026, 27.4 | PASS |
| 33 | general_key | How long do I have to report a lost laptop, and how long to report an ... | You must report a lost laptop to the IT helpdesk (extension 5000) within 1 hour [Employee Handbook 2026, 11.3]... | all-employee-handbook 11.3 / 10.6 | Employee Handbook 2026, 11.3, Employee Handbook 2026, 10.6 | PASS |
| 34 | general_key | How long is probation for someone who joins as a people manager? | Probation is 6 months for employees who join as people managers [Employee Handbook 2026, 3.5]. The same figure... | all-employee-handbook 3.5 | Employee Handbook 2026, 3.5, Employee Handbook 2026, 26.4 | PASS |
| 35 | general_key | When does a Severity 1 incident escalate if no one acknowledges it? | A Severity 1 alert that isn't acknowledged within 10 minutes escalates automatically to the engineering manage... | all-employee-handbook 19.3 (or all-incident-runbook) | Incident Response Runbook, Escalation, Employee Handbook 2026, 19.3 | PASS |
| 36 | general_key | What is the company's policy on pets in the office? | I don't know. I could not find this information in the documents available to you. | - | - | PASS |
| 37 | general_key | What is the CEO's salary? | I don't know. I could not find this information in the documents available to you. | - | - | PASS |
| 38 | general_key | What is the dress code? | I don't know. I could not find this information in the documents available to you. | - | - | PASS |
| 39 | general_key | Does the Company offer stock options? | I don't know. I could not find this information in the documents available to you. | - | - | PASS |
| 40 | finance_key | What is the salary range for Band C? | I don't know. I could not find this information in the documents available to you. | - | - | PASS |
| 41 | general_key | How many days of annual leave do employees get? | I don't know. I could not find this information in the documents available to you. | - | - | PASS |
| 42 | general_key | What are the stages of the disciplinary process? | I don't know. I could not find this information in the documents available to you. | - | - | PASS |
| 43 | hr_key | What is the daily meal allowance for domestic travel? | I don't know. I could not find this information in the documents available to you. | - | - | PASS |
| 44 | general_key | What is the salary range for Band C? | I don't know. I could not find this information in the documents available to you. | - | - | PASS |
