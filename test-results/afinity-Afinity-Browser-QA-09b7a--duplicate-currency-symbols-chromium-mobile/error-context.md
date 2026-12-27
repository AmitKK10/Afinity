# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: afinity.spec.ts >> Afinity Browser QA & E2E Regression >> loads Home without console errors, page errors, or duplicate currency symbols
- Location: tests/e2e/afinity.spec.ts:67:3

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 8

- Array []
+ Array [
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+   "Failed to load resource: the server responded with a status of 404 (Not Found)",
+ ]
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e2]:
    - link "Skip to main content" [ref=e3] [cursor=pointer]:
      - /url: /#main-content
    - generic [ref=e4]:
      - generic [ref=e5]:
        - banner [ref=e6]:
          - generic [ref=e7]:
            - generic [ref=e10]:
              - img "Afinity" [ref=e12]
              - generic [ref=e14]:
                - generic [ref=e15]: A
                - generic [ref=e16]: finity
            - button "Open Global Search" [ref=e19] [cursor=pointer]
            - generic [ref=e23]:
              - button "Enable Privacy Mode" [ref=e24] [cursor=pointer]
              - button "Refresh local storage data. Last synced Just now" [ref=e28] [cursor=pointer]
              - button "Open Preferences and Appearance" [ref=e34] [cursor=pointer]
              - button "Open Secondary Menu" [ref=e38] [cursor=pointer]
        - main [ref=e40]:
          - generic [ref=e42]:
            - generic [ref=e43]:
              - generic [ref=e44]:
                - generic [ref=e45]: balanced Layout
                - generic [ref=e48]: 20 of 20 cards active
                - generic [ref=e50] [cursor=pointer]:
                  - generic [ref=e51]: Data Mismatch Detected
                  - generic [ref=e59]: 2 mismatches
              - generic [ref=e64]:
                - button "Quick Reorder" [ref=e65] [cursor=pointer]
                - button "Customize Layout" [ref=e74] [cursor=pointer]
            - generic [ref=e82]:
              - generic [ref=e83]:
                - generic [ref=e84]:
                  - generic [ref=e90]:
                    - heading "Daily Money Overview" [level=2] [ref=e91]
                    - paragraph [ref=e92]: Factual position across cashflow, capital deployed, budgets & obligations
                  - link "Health Insights →" [ref=e93] [cursor=pointer]:
                    - /url: /#/health
                - generic [ref=e95]:
                  - text: This month you have a
                  - strong [ref=e96]: positive net cashflow of ₹69,550
                  - text: ", all active budgets are on track, and"
                  - strong [ref=e97]: ₹61,920
                  - text: in dues/commitments are coming up in the next 7 days.
                - generic [ref=e98]:
                  - generic [ref=e99]:
                    - generic [ref=e100]: This Month Net
                    - generic [ref=e105]: +₹69,550
                    - generic [ref=e106]: Operating surplus
                  - generic [ref=e107]:
                    - generic [ref=e108]: Capital Invested
                    - generic [ref=e115]: ₹0
                    - generic [ref=e116]: Deployed this month
                  - generic [ref=e117]:
                    - generic [ref=e118]: Budget Status
                    - generic [ref=e123]: All On Track
                    - generic [ref=e124]: Spending discipline
                  - generic [ref=e125]:
                    - generic [ref=e126]: Upcoming Due
                    - generic [ref=e132]: ₹1,43,075
                    - generic [ref=e133]: Next 30 days commitments
              - generic [ref=e134]:
                - generic [ref=e135]:
                  - generic [ref=e136]: Fast Action Shortcuts
                  - generic [ref=e137]: Instant SSOT Logging
                - generic [ref=e138]:
                  - button "Expense" [ref=e139] [cursor=pointer]
                  - button "Income" [ref=e142] [cursor=pointer]
                  - button "Transfer" [ref=e145] [cursor=pointer]
                  - button "Pay Card" [ref=e150] [cursor=pointer]
                  - button "Invest" [ref=e154] [cursor=pointer]
                  - button "Budgets" [ref=e161] [cursor=pointer]
                  - button "Goals" [ref=e166] [cursor=pointer]
            - generic [ref=e173]:
              - generic [ref=e174]:
                - generic [ref=e175]:
                  - button "Net Worth" [ref=e176] [cursor=pointer]
                  - button "Cashflow" [ref=e180] [cursor=pointer]
                - generic [ref=e185]:
                  - button "1M" [ref=e186] [cursor=pointer]
                  - button "3M" [ref=e187] [cursor=pointer]
                  - button "6M" [ref=e188] [cursor=pointer]
                  - button "1Y" [ref=e189] [cursor=pointer]
                  - button "ALL" [ref=e190] [cursor=pointer]
              - generic [ref=e191]:
                - generic [ref=e192]: Total Net Worth
                - generic [ref=e194]:
                  - generic [ref=e195]: ₹7,91,169
                  - generic [ref=e197]:
                    - generic [ref=e198]:
                      - generic [ref=e202]: +₹18,420·+3.96%
                      - generic [ref=e203]: this 1m
                    - generic [ref=e204]: Updated Synced Just now
                - generic [ref=e211]:
                  - generic [ref=e212]:
                    - generic [ref=e217]:
                      - generic [ref=e218]: 30-Day Net Worth Trajectory
                      - generic [ref=e220]: Nov 28 → Today
                    - generic [ref=e221]: +₹3,08,294 (+63.85%)
                  - application [ref=e230]
                  - generic [ref=e237]:
                    - generic [ref=e238]:
                      - generic [ref=e239]: 30D Baseline
                      - generic [ref=e240]: ₹4,82,875
                    - generic [ref=e241]:
                      - generic [ref=e242]: 30D Range
                      - generic [ref=e243]: ₹4,82,885 – ₹7,91,895
                    - generic [ref=e244]:
                      - generic [ref=e245]: Today's Vault
                      - generic [ref=e246]: ₹7,91,169
                - generic [ref=e247]:
                  - generic [ref=e248]:
                    - generic [ref=e249]:
                      - generic [ref=e250]:
                        - generic [ref=e251]: Total Assets
                        - generic [ref=e252]: Assets
                      - generic [ref=e253]: ₹8,94,244
                    - generic [ref=e254]:
                      - generic [ref=e255]:
                        - generic [ref=e256]: Total Liabilities
                        - generic [ref=e257]: Dues
                      - generic [ref=e258]: ₹1,03,075
                  - generic [ref=e259]:
                    - generic [ref=e260]:
                      - generic [ref=e261]: Liquid
                      - generic [ref=e262]: ₹2,65,350
                    - generic [ref=e263]:
                      - generic [ref=e264]: Investments
                      - generic [ref=e265]: ₹5,77,044
                    - generic [ref=e266]:
                      - generic [ref=e267]: Receivables
                      - generic [ref=e268]: ₹0
            - generic [ref=e270]:
              - generic [ref=e271]:
                - generic [ref=e277]:
                  - generic [ref=e278]:
                    - heading "Available Liquid Money" [level=3] [ref=e279]
                    - generic [ref=e280]: Immediate Access
                  - paragraph [ref=e281]: Unencumbered liquid cash across banks, physical cash vault, and wallets
                - button "View All Accounts" [ref=e282] [cursor=pointer]
              - generic [ref=e286]:
                - generic [ref=e287]:
                  - generic [ref=e288]: Total Accessible Liquid Capital
                  - generic [ref=e289]: ₹2,65,350
                - generic [ref=e290]: Direct Liquidity
              - generic [ref=e296]:
                - generic [ref=e297] [cursor=pointer]:
                  - generic [ref=e298]:
                    - generic [ref=e299]: Bank Accounts
                    - generic [ref=e305]: 8 accounts
                  - generic [ref=e306]: ₹2,24,850
                  - generic [ref=e307]: Operational checking & savings
                - generic [ref=e308] [cursor=pointer]:
                  - generic [ref=e309]:
                    - generic [ref=e310]: Physical Cash
                    - generic [ref=e315]: Recount
                  - generic [ref=e316]: ₹27,600
                  - generic [ref=e317]: Cash vault & hand denominations
                - generic [ref=e318] [cursor=pointer]:
                  - generic [ref=e319]:
                    - generic [ref=e320]: Digital Wallets
                    - generic [ref=e324]: 5 wallets
                  - generic [ref=e325]: ₹12,900
                  - generic [ref=e326]: Fast UPI & prepaid store balances
              - generic [ref=e327]:
                - generic [ref=e331]:
                  - text: "Credit Card Outstanding:"
                  - strong [ref=e332]: ₹98,575
                - generic [ref=e333]: Held separate • Operating liability, not an immediate cash deduction
            - generic [ref=e335]:
              - generic [ref=e336]:
                - generic [ref=e342]:
                  - generic [ref=e343]:
                    - heading "Monthly Cashflow & Trend" [level=3] [ref=e344]
                    - generic [ref=e345]: December 2026
                  - paragraph [ref=e346]: Operating liquidity delta and historical 6-month capital trajectory
                - button "Cashflow Ledger" [ref=e347] [cursor=pointer]
              - generic [ref=e351]:
                - generic [ref=e352]:
                  - generic [ref=e353]: Income
                  - generic [ref=e359]: ₹75,000
                  - generic [ref=e360]: Earned liquid earnings
                - generic [ref=e361]:
                  - generic [ref=e362]: Expenses
                  - generic [ref=e368]: ₹5,450
                  - generic [ref=e369]: Personal living spending
                - generic [ref=e370]:
                  - generic [ref=e371]: Net Cashflow
                  - generic [ref=e377]: +₹69,550
                  - generic [ref=e378]: Income − Expenses
                - generic [ref=e379]:
                  - generic [ref=e380]: Investments
                  - generic [ref=e388]: ₹0
                  - generic [ref=e389]: Capital deployed • ₹0 expense
              - generic [ref=e390]:
                - generic [ref=e391]:
                  - generic [ref=e392]: Recent Monthly Trajectory
                  - generic [ref=e396]: 1 month stored
                - generic [ref=e398]:
                  - generic [ref=e399]:
                    - generic [ref=e400]: Dec 2026
                    - generic [ref=e401]: Now
                  - generic [ref=e402]:
                    - generic [ref=e403]:
                      - generic [ref=e404]: "In:"
                      - generic [ref=e405]: +₹75 K
                    - generic [ref=e406]:
                      - generic [ref=e407]: "Out:"
                      - generic [ref=e408]: −₹5.5 K
                  - generic [ref=e409]:
                    - generic [ref=e410]: "Net:"
                    - generic [ref=e411]: +₹69.5 K
            - generic [ref=e413] [cursor=pointer]:
              - generic [ref=e414]:
                - generic [ref=e420]:
                  - generic [ref=e421]:
                    - heading "Budget Health" [level=3] [ref=e422]
                    - generic [ref=e423]: December 2026
                  - paragraph [ref=e424]: Discipline radar across category spending limits and actual consumption
                - generic [ref=e425]: Command Center
              - generic [ref=e429]:
                - generic [ref=e430]:
                  - generic [ref=e431]: Active Budgets
                  - generic [ref=e432]: 4 Active
                  - generic [ref=e433]: Categories tracked
                - generic [ref=e434]:
                  - generic [ref=e435]: Under Budget
                  - generic [ref=e440]: 4 Safe
                  - generic [ref=e441]: Well within limits
                - generic [ref=e442]:
                  - generic [ref=e443]: Near Limit
                  - generic [ref=e447]: 0 Warning
                  - generic [ref=e448]: Approaching ceiling
                - generic [ref=e449]:
                  - generic [ref=e450]: Over Budget
                  - generic [ref=e454]: 0 Over
                  - generic [ref=e455]: Limit exceeded
              - generic [ref=e456]:
                - generic [ref=e457]:
                  - generic [ref=e458]:
                    - text: "Overall Budget Utilization:"
                    - strong [ref=e459]: 25%
                  - generic [ref=e460]: ₹5,450 / ₹22,000
                - generic [ref=e463]:
                  - generic [ref=e464]:
                    - generic [ref=e465]: Food & Dining
                    - generic [ref=e466]: 73%
                  - generic [ref=e467]:
                    - generic [ref=e468]: Transport & Fuel
                    - generic [ref=e469]: 60%
                  - generic [ref=e470]:
                    - generic [ref=e471]: Shopping & Lifestyle
                    - generic [ref=e472]: 0%
            - generic [ref=e474] [cursor=pointer]:
              - generic [ref=e475]:
                - generic [ref=e482]:
                  - generic [ref=e483]:
                    - heading "Financial Goals" [level=3] [ref=e484]
                    - generic [ref=e485]: 4 Targets
                  - paragraph [ref=e486]: Authoritative milestone progress and linked cashflow income contributions
                - generic [ref=e487]: Goals Hub
              - generic [ref=e491]:
                - generic [ref=e492]:
                  - generic [ref=e493]:
                    - generic [ref=e494]:
                      - heading "Emergency Fund" [level=4] [ref=e495]
                      - generic [ref=e496]: "Target: 31 Dec 2026"
                    - generic [ref=e500]: 25%
                  - generic [ref=e503]:
                    - generic [ref=e504]: ₹25,000
                    - generic [ref=e505]: / ₹1,00,000
                - generic [ref=e506]:
                  - generic [ref=e507]:
                    - generic [ref=e508]:
                      - heading "Annual Travel & Vacation" [level=4] [ref=e509]
                      - generic [ref=e510]: "Target: 31 Oct 2026"
                    - generic [ref=e514]: 20%
                  - generic [ref=e517]:
                    - generic [ref=e518]: ₹10,000
                    - generic [ref=e519]: / ₹50,000
                - generic [ref=e520]:
                  - generic [ref=e521]:
                    - generic [ref=e522]:
                      - heading "Tech & Workstation Upgrade" [level=4] [ref=e523]
                      - generic [ref=e524]: "Target: 30 Nov 2026"
                    - generic [ref=e528]: 20%
                  - generic [ref=e531]:
                    - generic [ref=e532]: ₹15,000
                    - generic [ref=e533]: / ₹75,000
                - generic [ref=e534]:
                  - generic [ref=e535]:
                    - generic [ref=e536]:
                      - heading "Long-Term Wealth Corpus" [level=4] [ref=e537]
                      - generic [ref=e538]: "Target: 31 Dec 2027"
                    - generic [ref=e542]: 24%
                  - generic [ref=e545]:
                    - generic [ref=e546]: ₹1,20,000
                    - generic [ref=e547]: / ₹5,00,000
            - generic [ref=e549]:
              - generic [ref=e550]:
                - generic [ref=e551]:
                  - heading "Investment Portfolio" [level=2] [ref=e553]
                  - paragraph [ref=e554]: Market valuation, unrealized returns, and asset class holdings
                - button "Holdings (8)" [ref=e555] [cursor=pointer]
              - generic [ref=e559] [cursor=pointer]:
                - generic [ref=e560]:
                  - generic [ref=e566]:
                    - generic [ref=e567]:
                      - generic [ref=e568]: Investment Value
                      - generic [ref=e569]: ++22.58%
                    - generic [ref=e570]: ₹5,77,044
                  - generic [ref=e571]:
                    - generic [ref=e572]:
                      - generic [ref=e573]: Invested Amount
                      - generic [ref=e574]: ₹4,70,752
                    - generic [ref=e575]:
                      - generic [ref=e576]: Profit / Loss
                      - generic [ref=e577]: +₹1,06,292
                - generic [ref=e581]:
                  - generic [ref=e582]:
                    - generic [ref=e583]: "Stocks:"
                    - generic [ref=e584]: "2"
                  - generic [ref=e585]:
                    - generic [ref=e586]: "ETFs:"
                    - generic [ref=e587]: "1"
                  - generic [ref=e588]:
                    - generic [ref=e589]: "Mutual Funds:"
                    - generic [ref=e590]: "3"
                  - generic [ref=e591]:
                    - generic [ref=e592]: "Gold / SGB:"
                    - generic [ref=e593]: "1"
            - generic [ref=e595]:
              - generic [ref=e596]:
                - generic [ref=e597]:
                  - heading "Credit Cards & Dues" [level=2] [ref=e599]
                  - paragraph [ref=e600]: Live exposure, overall utilization, and upcoming statement deadlines
                - button "Command Center (6)" [ref=e601] [cursor=pointer]
              - generic [ref=e605] [cursor=pointer]:
                - generic [ref=e606]:
                  - generic [ref=e611]:
                    - generic [ref=e612]:
                      - generic [ref=e613]: Credit Outstanding
                      - generic [ref=e614]: 12.02% Utilized
                      - generic [ref=e615]: Manual Pay
                    - generic [ref=e616]: ₹90,075
                  - generic [ref=e618]:
                    - generic [ref=e619]: Nearest Payment Deadline
                    - generic [ref=e620]:
                      - generic [ref=e621]: ₹15,200 due 25 Dec 2026
                      - generic [ref=e622]: • Airtel Axis Card
                - generic [ref=e626]:
                  - generic [ref=e627]:
                    - generic [ref=e628]: Available Limit
                    - text: ₹7,19,925
                  - generic [ref=e629]:
                    - generic [ref=e630]: Total Limit Pool
                    - text: ₹8,10,000
                  - generic [ref=e631]:
                    - generic [ref=e632]: Payment Safety
                    - text: Auto-Pay Not Enabled
              - generic [ref=e633]:
                - generic [ref=e634] [cursor=pointer]:
                  - generic [ref=e635]:
                    - generic [ref=e636]: HDFC BANK
                    - generic [ref=e641]: REGALIA GOLD
                  - generic [ref=e642]:
                    - heading "Regalia Gold Metal" [level=4] [ref=e643]
                    - generic [ref=e644]: Regalia Gold Edition
                  - generic [ref=e645]: •••• 4192
                  - generic [ref=e662]:
                    - generic [ref=e663]:
                      - generic [ref=e664]: Cardholder
                      - generic [ref=e665]: ADITYA VERMA
                    - generic [ref=e666]:
                      - generic [ref=e667]: Valid Thru
                      - text: 08/29
                    - generic "VISA" [ref=e669]
                - generic [ref=e671] [cursor=pointer]:
                  - generic [ref=e672]:
                    - generic [ref=e674]:
                      - generic [ref=e675]: i
                      - generic [ref=e676]: ICICI Bank
                    - generic [ref=e677]: amazonpay
                  - generic [ref=e682]:
                    - heading "Amazon Pay ICICI" [level=4] [ref=e683]
                    - generic [ref=e684]: Amazon Pay 5% Unlimited
                  - generic [ref=e685]: •••• 5766
                  - generic [ref=e702]:
                    - generic [ref=e703]:
                      - generic [ref=e704]: Cardholder
                      - generic [ref=e705]: ADITYA VERMA
                    - generic [ref=e706]:
                      - generic [ref=e707]: Valid Thru
                      - text: 04/30
                    - generic "VISA" [ref=e709]
            - generic [ref=e714]:
              - generic [ref=e715]:
                - generic [ref=e720]:
                  - generic [ref=e721]:
                    - heading "Dues & Receivables" [level=3] [ref=e722]
                    - generic [ref=e723]: 6 People
                  - text: Receivables & Payables Ledger
                - generic [ref=e724]:
                  - button "Add New Entry" [ref=e725] [cursor=pointer]
                  - button "View All" [ref=e727] [cursor=pointer]
              - generic [ref=e731]:
                - generic [ref=e732]:
                  - generic [ref=e733]: Receive
                  - generic [ref=e737]: +₹30,300
                - generic [ref=e738]:
                  - generic [ref=e739]: Owe
                  - generic [ref=e743]: "-₹8,000"
                - generic [ref=e744]:
                  - generic [ref=e745]: Net
                  - generic [ref=e749]: +₹22,300
              - generic [ref=e750]:
                - strong [ref=e754]: 5 Overdue
                - generic [ref=e755]: ₹38,300
              - generic [ref=e756]:
                - generic [ref=e757]:
                  - generic [ref=e763]:
                    - generic [ref=e764]: Rohit Sharma
                    - generic [ref=e765]: 119 days overdue
                  - generic [ref=e766]:
                    - generic [ref=e767]: +₹20,000
                    - button "Receive Money" [ref=e768] [cursor=pointer]
                - generic [ref=e774]:
                  - generic [ref=e780]:
                    - generic [ref=e781]: Amit Patel
                    - generic [ref=e782]: 113 days overdue
                  - generic [ref=e783]:
                    - generic [ref=e784]: +₹10,000
                    - button "Receive Money" [ref=e785] [cursor=pointer]
                - generic [ref=e791]:
                  - generic [ref=e797]:
                    - generic [ref=e798]: Society Office
                    - generic [ref=e799]: 121 days overdue
                  - generic [ref=e800]:
                    - generic [ref=e801]: "-₹8,000"
                    - button "Pay Money" [ref=e802] [cursor=pointer]
            - generic [ref=e809]:
              - generic [ref=e810]:
                - generic [ref=e815]:
                  - heading "Upcoming 30 Days 13 Due" [level=3] [ref=e816]:
                    - generic [ref=e817]: Upcoming 30 Days
                    - generic [ref=e818]: 13 Due
                  - paragraph [ref=e819]: Chronological schedule of SIP deductions & credit card statement dues
                - generic [ref=e820]:
                  - button "All (13)" [ref=e821] [cursor=pointer]
                  - button "SIPs (5)" [ref=e822] [cursor=pointer]
                  - button "Cards (5)" [ref=e823] [cursor=pointer]
                  - button "Bills (3)" [ref=e824] [cursor=pointer]
                  - button "Dues (0)" [ref=e825] [cursor=pointer]
              - generic [ref=e826]:
                - generic [ref=e827]:
                  - generic [ref=e831]: "Next 30 Days Outflow:"
                  - generic [ref=e832]: ₹1,43,075
                - generic [ref=e833]: 8 of 13 commitments covered
              - generic [ref=e837]:
                - generic [ref=e839] [cursor=pointer]:
                  - generic [ref=e840]:
                    - generic [ref=e841]:
                      - generic [ref=e842]: Dec
                      - text: "25"
                      - generic [ref=e843]: Overdue
                    - generic [ref=e849]:
                      - generic [ref=e850]:
                        - generic [ref=e851]: Airtel Axis Card
                        - generic [ref=e852]: Credit Card
                      - generic [ref=e853]:
                        - generic [ref=e858]: Manual Payment
                        - generic [ref=e859]: •
                        - generic [ref=e860]: "Bal: ₹0"
                  - generic [ref=e862]:
                    - generic [ref=e863]: ₹15,200
                    - generic [ref=e864]: Manual Payment
                - generic [ref=e873] [cursor=pointer]:
                  - generic [ref=e874]:
                    - generic [ref=e875]:
                      - generic [ref=e876]: Dec
                      - text: "30"
                      - generic [ref=e877]: In 3 days
                    - generic [ref=e883]:
                      - generic [ref=e884]:
                        - generic [ref=e885]: SBI SimplyCLICK
                        - generic [ref=e886]: Credit Card
                      - generic [ref=e887]:
                        - generic [ref=e892]: Manual Payment
                        - generic [ref=e893]: •
                        - generic [ref=e894]: "Bal: ₹0"
                  - generic [ref=e896]:
                    - generic [ref=e897]: ₹8,500
                    - generic [ref=e898]: Manual Payment
                - generic [ref=e907] [cursor=pointer]:
                  - generic [ref=e908]:
                    - generic [ref=e909]:
                      - generic [ref=e910]: Dec
                      - text: "30"
                      - generic [ref=e911]: In 4 days
                    - generic [ref=e917]:
                      - generic [ref=e918]:
                        - generic [ref=e919]: Monthly Salary Credit
                        - generic [ref=e920]: Bill
                      - generic [ref=e921]:
                        - generic [ref=e926]: Bank Account
                        - generic [ref=e927]: •
                        - generic [ref=e928]: "Bal: ₹0"
                  - generic [ref=e930]:
                    - generic [ref=e931]: ₹15,000
                    - generic [ref=e932]: Sufficient Balance
                - generic [ref=e942] [cursor=pointer]:
                  - generic [ref=e943]:
                    - generic [ref=e944]:
                      - generic [ref=e945]: Jan
                      - text: "1"
                      - generic [ref=e946]: In 5 days
                    - generic [ref=e952]:
                      - generic [ref=e953]:
                        - generic [ref=e954]: HDFC Regalia Gold
                        - generic [ref=e955]: Credit Card
                      - generic [ref=e956]:
                        - generic [ref=e961]: Manual Payment
                        - generic [ref=e962]: •
                        - generic [ref=e963]: "Bal: ₹0"
                  - generic [ref=e965]:
                    - generic [ref=e966]: ₹38,420
                    - generic [ref=e967]: Manual Payment
                - generic [ref=e976] [cursor=pointer]:
                  - generic [ref=e977]:
                    - generic [ref=e978]:
                      - generic [ref=e979]: Jan
                      - text: "5"
                      - generic [ref=e980]: In 10 days
                    - generic [ref=e989]:
                      - generic [ref=e990]:
                        - generic [ref=e991]: Parag Parikh Flexi Cap Fund Direct-G
                        - generic [ref=e992]: SIP
                      - generic [ref=e993]:
                        - generic [ref=e998]: Salary Account
                        - generic [ref=e999]: •
                        - generic [ref=e1000]: "Bal: ₹42,500"
                  - generic [ref=e1002]:
                    - generic [ref=e1003]: ₹5,000
                    - generic [ref=e1004]: Sufficient Balance
                - generic [ref=e1014] [cursor=pointer]:
                  - generic [ref=e1015]:
                    - generic [ref=e1016]:
                      - generic [ref=e1017]: Jan
                      - text: "7"
                      - generic [ref=e1018]: In 11 days
                    - generic [ref=e1024]:
                      - generic [ref=e1025]:
                        - generic [ref=e1026]: Amazon Pay ICICI
                        - generic [ref=e1027]: Credit Card
                      - generic [ref=e1028]:
                        - generic [ref=e1033]: Manual Payment
                        - generic [ref=e1034]: •
                        - generic [ref=e1035]: "Bal: ₹0"
                  - generic [ref=e1037]:
                    - generic [ref=e1038]: ₹14,500
                    - generic [ref=e1039]: Manual Payment
                - generic [ref=e1048] [cursor=pointer]:
                  - generic [ref=e1049]:
                    - generic [ref=e1050]:
                      - generic [ref=e1051]: Jan
                      - text: "7"
                      - generic [ref=e1052]: In 11 days
                    - generic [ref=e1058]:
                      - generic [ref=e1059]:
                        - generic [ref=e1060]: ICICI Sapphiro
                        - generic [ref=e1061]: Credit Card
                      - generic [ref=e1062]:
                        - generic [ref=e1067]: Manual Payment
                        - generic [ref=e1068]: •
                        - generic [ref=e1069]: "Bal: ₹0"
                  - generic [ref=e1071]:
                    - generic [ref=e1072]: ₹21,955
                    - generic [ref=e1073]: Manual Payment
                - generic [ref=e1082] [cursor=pointer]:
                  - generic [ref=e1083]:
                    - generic [ref=e1084]:
                      - generic [ref=e1085]: Jan
                      - text: "7"
                      - generic [ref=e1086]: In 12 days
                    - generic [ref=e1092]:
                      - generic [ref=e1093]:
                        - generic [ref=e1094]: House Rent
                        - generic [ref=e1095]: Bill
                      - generic [ref=e1096]:
                        - generic [ref=e1101]: Salary Account
                        - generic [ref=e1102]: •
                        - generic [ref=e1103]: "Bal: ₹42,500"
                  - generic [ref=e1105]:
                    - generic [ref=e1106]: ₹8,000
                    - generic [ref=e1107]: Sufficient Balance
                - generic [ref=e1117] [cursor=pointer]:
                  - generic [ref=e1118]:
                    - generic [ref=e1119]:
                      - generic [ref=e1120]: Jan
                      - text: "10"
                      - generic [ref=e1121]: In 15 days
                    - generic [ref=e1130]:
                      - generic [ref=e1131]:
                        - generic [ref=e1132]: SBI Small Cap Fund Direct-G
                        - generic [ref=e1133]: SIP
                      - generic [ref=e1134]:
                        - generic [ref=e1139]: Salary Account
                        - generic [ref=e1140]: •
                        - generic [ref=e1141]: "Bal: ₹42,500"
                  - generic [ref=e1143]:
                    - generic [ref=e1144]: ₹3,000
                    - generic [ref=e1145]: Sufficient Balance
                - generic [ref=e1155] [cursor=pointer]:
                  - generic [ref=e1156]:
                    - generic [ref=e1157]:
                      - generic [ref=e1158]: Jan
                      - text: "10"
                      - generic [ref=e1159]: In 15 days
                    - generic [ref=e1165]:
                      - generic [ref=e1166]:
                        - generic [ref=e1167]: HDFC to Cash Vault Transfer
                        - generic [ref=e1168]: Bill
                      - generic [ref=e1169]:
                        - generic [ref=e1174]: Salary Account
                        - generic [ref=e1175]: •
                        - generic [ref=e1176]: "Bal: ₹42,500"
                  - generic [ref=e1178]:
                    - generic [ref=e1179]: ₹2,000
                    - generic [ref=e1180]: Sufficient Balance
                - generic [ref=e1190] [cursor=pointer]:
                  - generic [ref=e1191]:
                    - generic [ref=e1192]:
                      - generic [ref=e1193]: Jan
                      - text: "15"
                      - generic [ref=e1194]: In 20 days
                    - generic [ref=e1203]:
                      - generic [ref=e1204]:
                        - generic [ref=e1205]: Nippon India Small Cap Fund Direct-G
                        - generic [ref=e1206]: SIP
                      - generic [ref=e1207]:
                        - generic [ref=e1212]: Smart Current Account
                        - generic [ref=e1213]: •
                        - generic [ref=e1214]: "Bal: ₹32,150"
                  - generic [ref=e1216]:
                    - generic [ref=e1217]: ₹2,500
                    - generic [ref=e1218]: Sufficient Balance
                - generic [ref=e1228] [cursor=pointer]:
                  - generic [ref=e1229]:
                    - generic [ref=e1230]:
                      - generic [ref=e1231]: Jan
                      - text: "15"
                      - generic [ref=e1232]: In 20 days
                    - generic [ref=e1241]:
                      - generic [ref=e1242]:
                        - generic [ref=e1243]: Mirae Asset Large Cap Fund Direct-G
                        - generic [ref=e1244]: SIP
                      - generic [ref=e1245]:
                        - generic [ref=e1250]: Smart Current Account
                        - generic [ref=e1251]: •
                        - generic [ref=e1252]: "Bal: ₹32,150"
                  - generic [ref=e1254]:
                    - generic [ref=e1255]: ₹4,000
                    - generic [ref=e1256]: Sufficient Balance
                - generic [ref=e1266] [cursor=pointer]:
                  - generic [ref=e1267]:
                    - generic [ref=e1268]:
                      - generic [ref=e1269]: Jan
                      - text: "25"
                      - generic [ref=e1270]: In 30 days
                    - generic [ref=e1279]:
                      - generic [ref=e1280]:
                        - generic [ref=e1281]: HDFC Index Fund Nifty 50 Plan Direct-G
                        - generic [ref=e1282]: SIP
                      - generic [ref=e1283]:
                        - generic [ref=e1288]: Family Emergency Savings
                        - generic [ref=e1289]: •
                        - generic [ref=e1290]: "Bal: ₹35,200"
                  - generic [ref=e1292]:
                    - generic [ref=e1293]: ₹5,000
                    - generic [ref=e1294]: Sufficient Balance
            - generic [ref=e1304]:
              - generic [ref=e1305]:
                - generic [ref=e1311]:
                  - generic [ref=e1312]:
                    - heading "Recent Financial Activity" [level=3] [ref=e1313]
                    - generic [ref=e1314]: Authoritative SSOT
                  - paragraph [ref=e1315]: Latest actual inflows, outlays, capital deployments, and account transfers
                - button "View Full Ledger" [ref=e1316] [cursor=pointer]
              - generic [ref=e1320]:
                - generic [ref=e1321] [cursor=pointer]:
                  - generic [ref=e1327]:
                    - generic [ref=e1328]:
                      - generic [ref=e1329]: Mainland China / Team Dinner
                      - generic [ref=e1330]: EXPENSE
                      - generic [ref=e1331]: • Food & Dining
                    - generic [ref=e1332]:
                      - generic [ref=e1333]: 18 Dec 2026
                      - generic [ref=e1334]: •
                      - generic [ref=e1335]: ICICI Smart Current Account
                      - generic [ref=e1336]: Split
                  - generic [ref=e1343]:
                    - generic [ref=e1344]:
                      - generic [ref=e1345]: −₹400
                      - generic [ref=e1346]: (₹1,000 total bill)
                    - button "Inspect complete double-entry audit trail" [ref=e1347]
                - generic [ref=e1351] [cursor=pointer]:
                  - generic [ref=e1357]:
                    - generic [ref=e1358]:
                      - generic [ref=e1359]: Shell Petrol Pump
                      - generic [ref=e1360]: EXPENSE
                      - generic [ref=e1361]: • Transport & Fuel
                    - generic [ref=e1362]:
                      - generic [ref=e1363]: 15 Dec 2026
                      - generic [ref=e1364]: •
                      - generic [ref=e1365]: Daily Pocket Wallet
                  - generic [ref=e1366]:
                    - generic [ref=e1367]: −₹1,800
                    - button "Inspect complete double-entry audit trail" [ref=e1369]
                - generic [ref=e1373] [cursor=pointer]:
                  - generic [ref=e1379]:
                    - generic [ref=e1380]:
                      - generic [ref=e1381]: Nature Basket Supermarket
                      - generic [ref=e1382]: EXPENSE
                      - generic [ref=e1383]: • Food & Dining
                    - generic [ref=e1384]:
                      - generic [ref=e1385]: 12 Dec 2026
                      - generic [ref=e1386]: •
                      - generic [ref=e1387]: HDFC Salary Account
                  - generic [ref=e1388]:
                    - generic [ref=e1389]: −₹3,250
                    - button "Inspect complete double-entry audit trail" [ref=e1391]
                - generic [ref=e1395] [cursor=pointer]:
                  - generic [ref=e1401]:
                    - generic [ref=e1402]:
                      - generic [ref=e1403]: Tech Innovators Pvt Ltd
                      - generic [ref=e1404]: INCOME
                      - generic [ref=e1405]: • Salary & Earnings
                    - generic [ref=e1406]:
                      - generic [ref=e1407]: 1 Dec 2026
                      - generic [ref=e1408]: •
                      - generic [ref=e1409]: HDFC Salary Account
                  - generic [ref=e1410]:
                    - generic [ref=e1411]: +₹75,000
                    - button "Inspect complete double-entry audit trail" [ref=e1413]
            - generic [ref=e1418]:
              - generic [ref=e1420]:
                - heading "Quick Vault Actions" [level=2] [ref=e1422]
                - paragraph [ref=e1423]: Fast balance adjustments and transaction logging
              - generic [ref=e1424]:
                - button "Physical Cash Notes & Denominations" [ref=e1425] [cursor=pointer]:
                  - generic [ref=e1430]: Physical Cash
                  - generic [ref=e1431]: Notes & Denominations
                - button "Bank Balance Update closing" [ref=e1432] [cursor=pointer]:
                  - generic [ref=e1438]: Bank Balance
                  - generic [ref=e1439]: Update closing
                - button "Credit Dues Bill & limits" [ref=e1440] [cursor=pointer]:
                  - generic [ref=e1444]: Credit Dues
                  - generic [ref=e1445]: Bill & limits
                - button "Investments Valuation check" [ref=e1446] [cursor=pointer]:
                  - generic [ref=e1451]: Investments
                  - generic [ref=e1452]: Valuation check
            - generic [ref=e1454]:
              - generic [ref=e1455]:
                - generic [ref=e1456]:
                  - heading "Assets Breakdown" [level=3] [ref=e1462]
                  - generic [ref=e1463]: 5 categories
                - generic [ref=e1464]:
                  - button "Investments Stocks • MFs • Gold Portfolio ₹5,77,044" [ref=e1466] [cursor=pointer]:
                    - generic [ref=e1467]:
                      - generic [ref=e1468]:
                        - generic [ref=e1474]:
                          - heading "Investments" [level=4] [ref=e1475]
                          - paragraph [ref=e1476]: Stocks • MFs • Gold
                        - generic [ref=e1477]: Portfolio
                      - generic [ref=e1478]: ₹5,77,044
                  - button "Banks & FDs 3 Accounts + 1 FD Liquid ₹2,24,850" [ref=e1483] [cursor=pointer]:
                    - generic [ref=e1484]:
                      - generic [ref=e1485]:
                        - generic [ref=e1492]:
                          - heading "Banks & FDs" [level=4] [ref=e1493]
                          - paragraph [ref=e1494]: 3 Accounts + 1 FD
                        - generic [ref=e1495]: Liquid
                      - generic [ref=e1496]: ₹2,24,850
                  - button "Cash in Hand Locker & Pocket notes Physical ₹27,600" [ref=e1501] [cursor=pointer]:
                    - generic [ref=e1502]:
                      - generic [ref=e1503]:
                        - generic [ref=e1509]:
                          - heading "Cash in Hand" [level=4] [ref=e1510]
                          - paragraph [ref=e1511]: Locker & Pocket notes
                        - generic [ref=e1512]: Physical
                      - generic [ref=e1513]: ₹27,600
                  - button "Digital Wallets Amazon Pay & Paytm UPI/Wallet ₹12,900" [ref=e1518] [cursor=pointer]:
                    - generic [ref=e1519]:
                      - generic [ref=e1520]:
                        - generic [ref=e1525]:
                          - heading "Digital Wallets" [level=4] [ref=e1526]
                          - paragraph [ref=e1527]: Amazon Pay & Paytm
                        - generic [ref=e1528]: UPI/Wallet
                      - generic [ref=e1529]: ₹12,900
                  - button "Receivables (Khatabook) Money owed to you 2 People ₹0" [ref=e1534] [cursor=pointer]:
                    - generic [ref=e1535]:
                      - generic [ref=e1536]:
                        - generic [ref=e1541]:
                          - heading "Receivables (Khatabook)" [level=4] [ref=e1542]
                          - paragraph [ref=e1543]: Money owed to you
                        - generic [ref=e1544]: 2 People
                      - generic [ref=e1545]: ₹0
              - generic [ref=e1549]:
                - generic [ref=e1550]:
                  - heading "Liabilities & Dues" [level=3] [ref=e1556]
                  - generic [ref=e1557]: 2 categories
                - generic [ref=e1558]:
                  - button "Credit Cards Outstanding 4 Active Cards 11.8% Avg Util ₹98,575" [ref=e1560] [cursor=pointer]:
                    - generic [ref=e1561]:
                      - generic [ref=e1562]:
                        - generic [ref=e1567]:
                          - heading "Credit Cards Outstanding" [level=4] [ref=e1568]
                          - paragraph [ref=e1569]: 4 Active Cards
                        - generic [ref=e1570]: 11.8% Avg Util
                      - generic [ref=e1571]: ₹98,575
                  - button "Payables (Bills & Dues) Society Maintenance Due Aug 28 ₹0" [ref=e1576] [cursor=pointer]:
                    - generic [ref=e1577]:
                      - generic [ref=e1578]:
                        - generic [ref=e1583]:
                          - heading "Payables (Bills & Dues)" [level=4] [ref=e1584]
                          - paragraph [ref=e1585]: Society Maintenance
                        - generic [ref=e1586]: Due Aug 28
                      - generic [ref=e1587]: ₹0
            - generic [ref=e1592]:
              - generic [ref=e1593]:
                - generic [ref=e1599]:
                  - heading "Asset Distribution 4 Classes" [level=3] [ref=e1600]:
                    - generic [ref=e1601]: Asset Distribution
                    - generic [ref=e1602]: 4 Classes
                  - paragraph [ref=e1603]: Percentage allocation across your liquid, invested & credit assets
                - generic [ref=e1604]:
                  - button "Asset Classes" [ref=e1605] [cursor=pointer]
                  - button "Net Capital" [ref=e1606] [cursor=pointer]
              - generic [ref=e1607]:
                - generic [ref=e1608]:
                  - generic [ref=e1609]:
                    - application [ref=e1612]:
                      - generic [ref=e1615]:
                        - generic [ref=e1618] [cursor=pointer]
                        - generic [ref=e1621] [cursor=pointer]
                        - generic [ref=e1624] [cursor=pointer]
                        - generic [ref=e1627] [cursor=pointer]
                    - generic:
                      - generic: Total Assets
                      - generic: ₹8,94,244
                      - generic: 100% Allocated
                  - generic [ref=e1628]: Tap on any slice to filter and navigate to that asset class
                - generic [ref=e1629]:
                  - generic [ref=e1631] [cursor=pointer]:
                    - generic [ref=e1632]: Investments & Equities
                    - generic [ref=e1641]:
                      - generic [ref=e1642]: ₹5,77,044
                      - generic [ref=e1643]: 70.4%
                  - generic [ref=e1650] [cursor=pointer]:
                    - generic [ref=e1651]: Bank Accounts & FDs
                    - generic [ref=e1661]:
                      - generic [ref=e1662]: ₹2,24,850
                      - generic [ref=e1663]: 25.1%
                  - generic [ref=e1670] [cursor=pointer]:
                    - generic [ref=e1671]: Physical Cash Vault
                    - generic [ref=e1680]:
                      - generic [ref=e1681]: ₹27,600
                      - generic [ref=e1682]: 3.1%
                  - generic [ref=e1689] [cursor=pointer]:
                    - generic [ref=e1690]: Digital Wallets
                    - generic [ref=e1699]:
                      - generic [ref=e1700]: ₹12,900
                      - generic [ref=e1701]: 1.4%
            - generic [ref=e1709]:
              - generic [ref=e1710]:
                - generic [ref=e1715]:
                  - heading "Net Worth Growth Trajectory" [level=4] [ref=e1716]
                  - paragraph [ref=e1717]: 30-day continuous net worth trajectory based on real-time movements
                - generic [ref=e1719]:
                  - button "30D Trajectory" [ref=e1720] [cursor=pointer]
                  - button "All Snapshots" [ref=e1721] [cursor=pointer]
              - application [ref=e1726]:
                - generic [ref=e1741]:
                  - generic [ref=e1742]:
                    - generic [ref=e1743]: Dec 1
                    - generic [ref=e1745]: Dec 6
                    - generic [ref=e1747]: Dec 11
                    - generic [ref=e1749]: Dec 16
                    - generic [ref=e1751]: Dec 21
                    - generic [ref=e1753]: Dec 27
                  - generic [ref=e1755]:
                    - generic [ref=e1756]: ₹0
                    - generic [ref=e1758]: ₹2.5 L
                    - generic [ref=e1760]: ₹5 L
                    - generic [ref=e1762]: ₹7.5 L
                    - generic [ref=e1764]: ₹10 L
            - generic [ref=e1767]:
              - generic [ref=e1768]:
                - generic [ref=e1774]:
                  - generic [ref=e1775]:
                    - heading "Available Cash After Commitments" [level=3] [ref=e1776]
                    - generic [ref=e1777]: 🟢 Financially Safe
                  - paragraph [ref=e1778]: You have sufficient active bank liquidity to cover all upcoming SIPs & card dues with a surplus of ₹21,775.
                - generic [ref=e1779]:
                  - generic [ref=e1780]: Safe Available Cash
                  - generic [ref=e1781]: ₹21,775
              - generic [ref=e1783]:
                - generic [ref=e1784] [cursor=pointer]:
                  - generic [ref=e1785]:
                    - generic [ref=e1786]: Active Bank Balance
                    - generic [ref=e1792]: 6 Banks
                  - generic [ref=e1793]: ₹1,39,850
                - generic [ref=e1794] [cursor=pointer]:
                  - generic [ref=e1795]:
                    - generic [ref=e1796]: Upcoming SIPs
                    - generic [ref=e1803]: 5 SIPs
                  - generic [ref=e1804]: ₹19,500
                - generic [ref=e1805] [cursor=pointer]:
                  - generic [ref=e1806]:
                    - generic [ref=e1807]: Credit Card Dues
                    - generic [ref=e1811]: 6 Cards
                  - generic [ref=e1812]: ₹98,575
              - generic [ref=e1814]:
                - generic [ref=e1815]: Commitment Utilization (84% of bank balance)
                - generic [ref=e1816]: "Committed: ₹1,18,075 / ₹1,39,850"
              - generic [ref=e1819]:
                - generic [ref=e1820]: "Healthy liquidity margin: 16% unencumbered buffer."
                - generic [ref=e1824]:
                  - button "View SIPs" [ref=e1825] [cursor=pointer]
                  - button "View Credit Cards" [ref=e1829] [cursor=pointer]
            - generic [ref=e1834]:
              - generic [ref=e1835]:
                - heading "Action Required (1)" [level=3] [ref=e1838]
                - generic [ref=e1839]: Immediate attention
              - generic [ref=e1842] [cursor=pointer]:
                - generic [ref=e1847]:
                  - generic [ref=e1848]:
                    - generic [ref=e1849]: SBI SimplyCLICK Due in 3 days
                    - generic [ref=e1850]: DUE SOON
                  - paragraph [ref=e1851]: Total due of ₹8,500 scheduled on 30 Dec 2026.
                - generic [ref=e1852]:
                  - generic [ref=e1853]:
                    - generic [ref=e1854]: Shortfall / Due
                    - text: ₹8,500
                  - generic [ref=e1855]: Review
            - region "Quick Financial Snapshot" [ref=e1860]:
              - generic [ref=e1861]:
                - generic [ref=e1866]:
                  - generic [ref=e1867]:
                    - heading "Quick Financial Snapshot" [level=2] [ref=e1868]
                    - generic [ref=e1869]: Summary
                  - paragraph [ref=e1870]: Overview of your balance sheet & upcoming commitments
                - generic [ref=e1871]:
                  - generic "Available bank balance (₹1,44,850) safely covers upcoming dues." [ref=e1872] [cursor=pointer]: SAFE TO PAY
                  - button "Hide numbers for privacy (••••••)" [ref=e1877] [cursor=pointer]
                  - button "Refresh IndexedDB & financial state" [ref=e1881] [cursor=pointer]
              - generic [ref=e1887]:
                - generic [ref=e1888]:
                  - generic [ref=e1889]: Current Net Worth
                  - generic [ref=e1891]: ₹7,91,169
                - button "Update Closing Balances" [ref=e1894] [cursor=pointer]
              - generic [ref=e1898]:
                - generic [ref=e1899] [cursor=pointer]:
                  - generic [ref=e1900]: Bank Balance
                  - generic [ref=e1909]: ₹1,44,850
                  - generic [ref=e1910]:
                    - generic [ref=e1911]: 6 active banks
                    - generic [ref=e1912]: Liquid
                - generic [ref=e1913] [cursor=pointer]:
                  - generic [ref=e1914]: Investments
                  - generic [ref=e1922]: ₹5,77,044
                  - generic [ref=e1923]:
                    - generic [ref=e1924]: 8 holdings
                    - generic [ref=e1925]: +₹1.06 L
                - generic [ref=e1926] [cursor=pointer]:
                  - generic [ref=e1927]: Credit Outstanding
                  - generic [ref=e1934]: ₹90,075
                  - generic [ref=e1935]:
                    - generic [ref=e1936]: 6 active cards
                    - generic [ref=e1937]: 12.02% limit used
              - generic [ref=e1939] [cursor=pointer]:
                - generic [ref=e1946]:
                  - generic [ref=e1947]:
                    - generic [ref=e1948]: CREDIT BILL DUE
                    - generic [ref=e1949]: Due Today
                  - generic [ref=e1950]: HDFC Bank Regalia Gold Metal
                - generic [ref=e1952]:
                  - generic [ref=e1953]: Commitment Due
                  - text: ₹38,420
              - generic [ref=e1957]:
                - generic [ref=e1958]: Available bank balance (₹1,44,850) safely covers upcoming dues.
                - button "Android Widget" [ref=e1962] [cursor=pointer]
            - generic [ref=e1967]:
              - generic [ref=e1968]:
                - generic [ref=e1969]:
                  - generic [ref=e1970]:
                    - heading "Financial Health Summary" [level=2] [ref=e1971]
                    - generic [ref=e1972]: Live
                  - paragraph [ref=e1974]: Live net position, gross capital, liabilities & liquid reserves
                - button "Full Health Diagnostics →" [ref=e1975] [cursor=pointer]
              - generic [ref=e1979]:
                - generic [ref=e1980] [cursor=pointer]:
                  - generic [ref=e1981]:
                    - generic [ref=e1982]: Net Worth
                    - generic [ref=e1987]: Total Equity
                  - generic [ref=e1988]:
                    - generic [ref=e1989]: ₹7,91,169
                    - generic [ref=e1990]: Assets minus Liabilities
                - generic [ref=e1995] [cursor=pointer]:
                  - generic [ref=e1996]:
                    - generic [ref=e1997]: Total Assets
                    - generic [ref=e2004]: Gross Capital
                  - generic [ref=e2005]:
                    - generic [ref=e2006]: ₹8,94,244
                    - generic [ref=e2007]: Cash, Banks, Equities & Dues
                - generic [ref=e2012] [cursor=pointer]:
                  - generic [ref=e2013]:
                    - generic [ref=e2014]: Total Liabilities
                    - generic [ref=e2019]: Exposure
                  - generic [ref=e2020]:
                    - generic [ref=e2021]: ₹1,03,075
                    - generic [ref=e2022]: Cards & Payables Due
                - generic [ref=e2027] [cursor=pointer]:
                  - generic [ref=e2028]:
                    - generic [ref=e2029]: Available Cash
                    - generic [ref=e2035]: Liquid Reserve
                  - generic [ref=e2036]:
                    - generic [ref=e2037]: ₹1,80,350
                    - generic [ref=e2038]: Banks, Cash & Wallets
                - generic [ref=e2043] [cursor=pointer]:
                  - generic [ref=e2044]:
                    - generic [ref=e2045]: Investment Value
                    - generic [ref=e2053]: Market Value
                  - generic [ref=e2054]:
                    - generic [ref=e2055]: ₹5,77,044
                    - generic [ref=e2056]: 8 Active Holdings
                - generic [ref=e2061] [cursor=pointer]:
                  - generic [ref=e2062]:
                    - generic [ref=e2063]: Overall P/L
                    - generic [ref=e2069]: Net Gain
                  - generic [ref=e2070]:
                    - generic [ref=e2071]: +₹1,06,292
                    - generic [ref=e2072]: ++22.58% All-time Gain
            - generic [ref=e2078]:
              - generic [ref=e2079]:
                - generic [ref=e2080]:
                  - heading "Primary Bank Accounts" [level=2] [ref=e2082]
                  - paragraph [ref=e2083]: Core operational checking and savings accounts
                - button "View all" [ref=e2084] [cursor=pointer]
              - generic [ref=e2088]:
                - generic [ref=e2089] [cursor=pointer]:
                  - generic [ref=e2096]:
                    - generic [ref=e2097]:
                      - heading "HDFC Salary Account" [level=4] [ref=e2098]
                      - generic [ref=e2099]: Active Bank
                    - paragraph [ref=e2100]: •••• 1234
                  - generic [ref=e2101]: ₹42,500
                - generic [ref=e2106] [cursor=pointer]:
                  - generic [ref=e2113]:
                    - generic [ref=e2114]:
                      - heading "HDFC Regular Savings" [level=4] [ref=e2115]
                      - generic [ref=e2116]: Active Bank
                    - paragraph [ref=e2117]: •••• 5678
                  - generic [ref=e2118]: ₹15,000
      - navigation "Primary mobile navigation":
        - generic [ref=e2123]:
          - button "Home" [ref=e2124] [cursor=pointer]
          - button "Accounts" [ref=e2132] [cursor=pointer]
          - generic [ref=e2138]:
            - button "Quick Update Financials" [ref=e2139] [cursor=pointer]
            - generic [ref=e2141]: Update
          - button "Investments" [ref=e2142] [cursor=pointer]:
            - generic [ref=e2146]: Invest
          - button "Credit" [ref=e2147] [cursor=pointer]
          - button "Cashflow" [ref=e2151] [cursor=pointer]
      - dialog "Welcome to Afinity" [ref=e2156]:
        - generic [active] [ref=e2158]:
          - generic [ref=e2159]:
            - generic [ref=e2160]:
              - heading "Welcome to Afinity" [level=3] [ref=e2161]
              - paragraph [ref=e2162]: Track • Analyze • Grow — Your Private Financial Command Center
            - button "Close dialog" [ref=e2163] [cursor=pointer]
          - generic [ref=e2168]:
            - generic [ref=e2175]:
              - generic [ref=e2181]:
                - generic [ref=e2182]: Step 1 of 5
                - heading "100% Local-First & Private" [level=3] [ref=e2183]
              - paragraph [ref=e2184]: Afinity stores all accounts, cards, balances, and history locally inside your browser’s IndexedDB vault. No server database is required.
              - generic [ref=e2185]: Zero registration, zero passwords, and zero tracking.
            - generic [ref=e2190]: Afinity never asks for Bank logins, OTPs, UPI PINs, or broker passwords.
            - generic [ref=e2195]:
              - button "Skip Tour" [ref=e2196] [cursor=pointer]
              - button "Next Step" [ref=e2197] [cursor=pointer]
  - generic [aria-hidden] [ref=e2201]: ₹0
```

# Test source

```ts
  1   | import { test, expect, type Page } from '@playwright/test';
  2   | 
  3   | /**
  4   |  * Afinity — Task 20.4 Playwright Browser E2E Regression Suite
  5   |  *
  6   |  * Every test runs in a fresh, isolated browser context (empty IndexedDB & localStorage).
  7   |  * NEVER run against a profile containing real user financial records.
  8   |  *
  9   |  * Note: This suite was authored in Task 20.4 as runnable CI/local automation.
  10  |  * Headless browser binaries are not installed in the build container, so runtime
  11  |  * execution is performed in CI (.github/workflows/browser-qa.yml) or locally.
  12  |  */
  13  | 
  14  | const PRIMARY_ROUTES = [
  15  |   '/#/',
  16  |   '/#/accounts',
  17  |   '/#/investments',
  18  |   '/#/credit',
  19  |   '/#/cashflow',
  20  |   '/#/cashflow/analytics',
  21  |   '/#/analytics',
  22  |   '/#/health',
  23  |   '/#/integrity',
  24  |   '/#/categories',
  25  |   '/#/widgets',
  26  | ];
  27  | 
  28  | const ROUTE_ALIASES = [
  29  |   '/#/dashboard',
  30  |   '/#/home',
  31  |   '/#/banks',
  32  |   '/#/cash',
  33  |   '/#/wallets',
  34  |   '/#/khatabook',
  35  |   '/#/portfolio',
  36  |   '/#/ipo',
  37  |   '/#/credit-cards',
  38  |   '/#/analysis',
  39  |   '/#/snapshots',
  40  |   '/#/cashflow/upcoming',
  41  |   '/#/financial-health',
  42  |   '/#/data-integrity',
  43  |   '/#/money-categories',
  44  |   '/#/android-widgets',
  45  | ];
  46  | 
  47  | const RESPONSIVE_VIEWPORTS = [
  48  |   { width: 320, height: 568, label: 'small-phone' },
  49  |   { width: 360, height: 800, label: 'android' },
  50  |   { width: 375, height: 812, label: 'iphone-mini' },
  51  |   { width: 390, height: 844, label: 'iphone-modern' },
  52  |   { width: 412, height: 915, label: 'pixel' },
  53  |   { width: 430, height: 932, label: 'large-phone' },
  54  |   { width: 768, height: 1024, label: 'tablet' },
  55  |   { width: 1024, height: 768, label: 'tablet-landscape' },
  56  |   { width: 1440, height: 900, label: 'desktop' },
  57  | ];
  58  | 
  59  | async function waitForAppReady(page: Page) {
  60  |   await page.waitForLoadState('domcontentloaded');
  61  |   // Wait for root React mount & initial hydration
  62  |   await page.locator('#root').waitFor({ state: 'visible', timeout: 15_000 });
  63  |   await page.waitForTimeout(400);
  64  | }
  65  | 
  66  | test.describe('Afinity Browser QA & E2E Regression', () => {
  67  |   test('loads Home without console errors, page errors, or duplicate currency symbols', async ({ page }) => {
  68  |     const consoleErrors: string[] = [];
  69  |     const pageErrors: string[] = [];
  70  |     page.on('console', (msg) => {
  71  |       if (msg.type() === 'error') consoleErrors.push(msg.text());
  72  |     });
  73  |     page.on('pageerror', (err) => pageErrors.push(err.message));
  74  | 
  75  |     await page.goto('/#/');
  76  |     await waitForAppReady(page);
  77  | 
  78  |     const bodyText = await page.locator('body').innerText();
  79  |     expect(bodyText.length).toBeGreaterThan(20);
  80  |     expect(bodyText).not.toContain('₹₹');
  81  |     expect(pageErrors).toEqual([]);
  82  |     expect(
  83  |       consoleErrors.filter((e) => !e.includes('favicon') && !e.includes('WebSocket'))
> 84  |     ).toEqual([]);
      |       ^ Error: expect(received).toEqual(expected) // deep equality
  85  |   });
  86  | 
  87  |   test('renders all primary routes and route aliases cleanly (lazy chunks included)', async ({ page }) => {
  88  |     const pageErrors: string[] = [];
  89  |     page.on('pageerror', (err) => pageErrors.push(err.message));
  90  | 
  91  |     for (const route of [...PRIMARY_ROUTES, ...ROUTE_ALIASES]) {
  92  |       await page.goto(route);
  93  |       await waitForAppReady(page);
  94  |       const bodyText = await page.locator('body').innerText();
  95  |       expect(bodyText.length, `Empty content on ${route}`).toBeGreaterThan(0);
  96  |       expect(bodyText, `Duplicate ₹₹ found on ${route}`).not.toContain('₹₹');
  97  |       expect(bodyText, `NaN leaked on ${route}`).not.toMatch(/\bNaN\b/);
  98  |     }
  99  | 
  100 |     expect(pageErrors).toEqual([]);
  101 |   });
  102 | 
  103 |   test('preserves pinch-to-zoom and keyboard skip link accessibility', async ({ page }) => {
  104 |     await page.goto('/#/');
  105 |     await waitForAppReady(page);
  106 | 
  107 |     const viewportContent = await page.locator('meta[name="viewport"]').getAttribute('content');
  108 |     expect(viewportContent).toBeTruthy();
  109 |     expect(viewportContent).not.toMatch(/user-scalable\s*=\s*no/i);
  110 |     expect(viewportContent).not.toMatch(/maximum-scale\s*=\s*1(\.0)?\b/i);
  111 | 
  112 |     await page.keyboard.press('Tab');
  113 |     const skipLink = page.getByRole('link', { name: /skip to main content/i });
  114 |     if ((await skipLink.count()) > 0) {
  115 |       await expect(skipLink).toBeVisible();
  116 |     }
  117 |   });
  118 | 
  119 |   test('strips quick_update query parameter after opening shortcut action once', async ({ page }) => {
  120 |     await page.goto('/#/?action=quick_update');
  121 |     await waitForAppReady(page);
  122 |     await page.waitForTimeout(500);
  123 | 
  124 |     // Parameter should be stripped so refresh does not reopen the sheet
  125 |     expect(page.url()).not.toContain('action=quick_update');
  126 |   });
  127 | 
  128 |   test('shows no horizontal overflow across all 9 target viewports on key routes', async ({ page }) => {
  129 |     const checkRoutes = ['/#/', '/#/accounts', '/#/cashflow', '/#/analytics', '/#/investments', '/#/credit'];
  130 | 
  131 |     for (const vp of RESPONSIVE_VIEWPORTS) {
  132 |       await page.setViewportSize({ width: vp.width, height: vp.height });
  133 |       for (const route of checkRoutes) {
  134 |         await page.goto(route);
  135 |         await waitForAppReady(page);
  136 |         const overflow = await page.evaluate(() => ({
  137 |           scrollWidth: document.documentElement.scrollWidth,
  138 |           innerWidth: window.innerWidth,
  139 |         }));
  140 |         expect(
  141 |           overflow.scrollWidth,
  142 |           `Horizontal overflow on ${route} at ${vp.width}x${vp.height} (${vp.label})`
  143 |         ).toBeLessThanOrEqual(overflow.innerWidth + 1);
  144 |       }
  145 |     }
  146 |   });
  147 | 
  148 |   test('registers service worker and serves cached shell offline', async ({ page, context }) => {
  149 |     await page.goto('/#/');
  150 |     await waitForAppReady(page);
  151 | 
  152 |     const swRegistered = await page.evaluate(async () => {
  153 |       if (!('serviceWorker' in navigator)) return false;
  154 |       const regs = await navigator.serviceWorker.getRegistrations();
  155 |       return regs.some((r) => r.active || r.installing || r.waiting);
  156 |     });
  157 | 
  158 |     if (swRegistered) {
  159 |       await page.waitForTimeout(1000);
  160 |       await context.setOffline(true);
  161 |       await page.goto('/#/accounts');
  162 |       await waitForAppReady(page);
  163 |       const text = await page.locator('body').innerText();
  164 |       expect(text.length).toBeGreaterThan(20);
  165 |       await context.setOffline(false);
  166 |     }
  167 |   });
  168 | 
  169 |   test('lazy-loads modal chunks only when opened (Settings / Backup / PDF export)', async ({ page }) => {
  170 |     const requestedChunks: string[] = [];
  171 |     page.on('request', (req) => {
  172 |       const url = req.url();
  173 |       if (url.includes('/assets/') && url.endsWith('.js')) {
  174 |         requestedChunks.push(url);
  175 |       }
  176 |     });
  177 | 
  178 |     await page.goto('/#/');
  179 |     await waitForAppReady(page);
  180 | 
  181 |     // PDF vendor chunk must NOT be eagerly fetched on initial Home load
  182 |     const loadedPdfInitially = requestedChunks.some((u) => u.includes('vendor-pdf'));
  183 |     expect(loadedPdfInitially).toBe(false);
  184 |   });
```