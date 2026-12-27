# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: afinity.spec.ts >> Afinity Browser QA & E2E Regression >> shows no horizontal overflow across all 9 target viewports on key routes
- Location: tests/e2e/afinity.spec.ts:128:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: page.setViewportSize: Test timeout of 30000ms exceeded.
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e2]:
    - link "Skip to main content" [ref=e3] [cursor=pointer]:
      - /url: /#main-content
    - generic [ref=e4]:
      - complementary [ref=e5]:
        - generic [ref=e6]:
          - generic [ref=e7] [cursor=pointer]:
            - img "Afinity" [ref=e9]
            - generic [ref=e10]:
              - generic [ref=e11]:
                - generic [ref=e12]: A
                - generic [ref=e13]: finity
              - generic [ref=e14]:
                - generic [ref=e15]: Track
                - generic [ref=e17]: Analyze
                - generic [ref=e19]: Grow
          - button "Collapse sidebar" [ref=e20] [cursor=pointer]
        - button "Quick Update Financials" [ref=e25] [cursor=pointer]:
          - generic [ref=e27]: Quick Update
        - generic [ref=e28]:
          - generic [ref=e29]:
            - generic [ref=e30]: Command Center
            - navigation "Command Center" [ref=e31]:
              - button "Home" [ref=e32] [cursor=pointer]
              - button "Cashflow" [ref=e39] [cursor=pointer]
          - generic [ref=e44]:
            - generic [ref=e45]: Wealth & Credit
            - navigation "Wealth & Credit" [ref=e46]:
              - button "Accounts & Cash" [ref=e47] [cursor=pointer]
              - button "Investments" [ref=e53] [cursor=pointer]
              - button "Credit Cards" [ref=e58] [cursor=pointer]
          - generic [ref=e63]:
            - generic [ref=e64]: Health & Analytics
            - navigation "Health & Analytics" [ref=e65]:
              - button "Analytics" [ref=e66] [cursor=pointer]
              - button "Financial Health" [ref=e71] [cursor=pointer]
              - button "Data Integrity" [ref=e76] [cursor=pointer]
          - generic [ref=e80]:
            - generic [ref=e81]: Tools & Ledgers
            - generic [ref=e82]:
              - button "SIPs & Safety" [ref=e83] [cursor=pointer]
              - button "PDF Statements" [ref=e87] [cursor=pointer]
              - button "Cash Denominations" [ref=e92] [cursor=pointer]
              - button "Dues & Receivables" [ref=e97] [cursor=pointer]
              - button "IPO Tracker" [ref=e101] [cursor=pointer]
              - button "Android Widgets" [ref=e106] [cursor=pointer]
              - button "Categories" [ref=e110] [cursor=pointer]
              - button "Snapshots" [ref=e116] [cursor=pointer]
              - button "Import Data" [ref=e122] [cursor=pointer]
              - button "Backup & Restore" [ref=e127] [cursor=pointer]
              - button "Settings & Security" [ref=e133] [cursor=pointer]
        - generic [ref=e138]:
          - button "Privacy Mode Off" [ref=e139] [cursor=pointer]:
            - generic [ref=e140]: Privacy Mode
            - generic [ref=e145]: "Off"
          - button "AF Personal Vault Synced 28s ago" [ref=e147] [cursor=pointer]:
            - generic [ref=e148]: AF
            - generic [ref=e149]:
              - paragraph [ref=e150]: Personal Vault
              - generic [ref=e151]: Synced 28s ago
      - generic [ref=e153]:
        - banner [ref=e154]:
          - generic [ref=e155]:
            - generic [ref=e158]:
              - img "Afinity" [ref=e160]
              - generic [ref=e162]:
                - generic [ref=e163]: A
                - generic [ref=e164]: finity
            - generic [ref=e166]:
              - button "Search accounts, investments, and cards" [ref=e167] [cursor=pointer]:
                - generic: Search accounts, cards, stocks...
                - generic [ref=e171]:
                  - generic [ref=e172]: ⌘
                  - generic [ref=e173]: K
              - button "Open Global Search" [ref=e174] [cursor=pointer]
            - generic [ref=e178]:
              - button "Enable Privacy Mode" [ref=e179] [cursor=pointer]
              - button "Refresh local storage data. Last synced 28s ago" [ref=e183] [cursor=pointer]
              - button "Open Preferences and Appearance" [ref=e189] [cursor=pointer]
              - button "Update" [ref=e193] [cursor=pointer]
              - button "Open Secondary Menu" [ref=e196] [cursor=pointer]
        - main [ref=e198]:
          - generic [ref=e200]:
            - generic [ref=e202]:
              - generic [ref=e203]:
                - generic [ref=e208]:
                  - generic [ref=e209]: Credit Cards
                  - generic [ref=e210]: 6 active cards · 1 shared pools
                - generic [ref=e211]:
                  - button "Export PDF" [ref=e212] [cursor=pointer]
                  - button "Pay Dues" [ref=e217] [cursor=pointer]
                  - button "Shared Pools" [ref=e222] [cursor=pointer]
                  - button "Add Card" [ref=e228] [cursor=pointer]
              - generic [ref=e231]:
                - generic [ref=e232]:
                  - generic [ref=e233]: Net outstanding liabilities
                  - generic [ref=e234]:
                    - generic [ref=e235]: ₹90,075
                    - generic [ref=e236]: 12.02% · Healthy (<30%)
                  - generic [ref=e237]: +₹1,200 refund / credit balance
                - generic [ref=e242]:
                  - generic [ref=e243]:
                    - generic [ref=e244]: Total Credit Pool
                    - text: ₹8,10,000
                    - generic [ref=e245]: Deduplicated limits
                  - generic [ref=e246]:
                    - generic [ref=e247]: Available Limit
                    - text: ₹7,12,625
                    - generic [ref=e248]: Ready to spend
              - generic [ref=e250]:
                - generic [ref=e251]:
                  - generic [ref=e252]: Overall Utilization
                  - generic [ref=e253]:
                    - generic [ref=e254]: ₹7,12,625 available
                    - generic [ref=e255]: 11.1%
                - progressbar "Overall Utilization" [ref=e256]
              - generic [ref=e258]:
                - generic [ref=e259]:
                  - generic [ref=e260]: My Cards (Self)
                  - generic [ref=e261]: ₹73,675
                  - generic [ref=e262]: 4 cards
                - generic [ref=e263]:
                  - generic [ref=e264]: Parent Cards
                  - generic [ref=e265]: ₹23,700
                  - generic [ref=e266]: 2 cards
                - generic [ref=e267]:
                  - generic [ref=e268]: Cards I Pay
                  - generic [ref=e269]: ₹88,875
                  - generic [ref=e270]: 5 cards
                - generic [ref=e271]:
                  - generic [ref=e272]: Parent Pays
                  - generic [ref=e273]: ₹8,500
                  - generic [ref=e274]: 1 cards
            - generic [ref=e275]:
              - generic [ref=e276]:
                - button "Command Center" [ref=e277] [cursor=pointer]
                - button "Billing Cycles" [ref=e284] [cursor=pointer]
                - button "Shared Pools (1)" [ref=e288] [cursor=pointer]
              - button "Pay Any Card" [ref=e294] [cursor=pointer]
            - generic [ref=e299]:
              - generic [ref=e300]:
                - generic [ref=e302]:
                  - generic [ref=e308]:
                    - generic [ref=e309]:
                      - heading "Credit Card Payment Safety" [level=3] [ref=e310]
                      - generic [ref=e311]: Auto-Pay Active (0)
                    - paragraph [ref=e312]: Live balance verification against linked bank accounts
                  - generic [ref=e313]: All Auto-Pay Balances Sufficient
                - generic [ref=e318]:
                  - generic [ref=e319]:
                    - heading "Combined Bank Liquidity (SIPs + Credit Cards)" [level=4] [ref=e324]
                    - generic [ref=e325]: Available − Upcoming SIPs − Upcoming Cards
                  - generic [ref=e326]:
                    - generic [ref=e327]:
                      - generic [ref=e328]:
                        - generic [ref=e335]:
                          - generic [ref=e336]: Salary Account
                          - generic [ref=e337]: •••• 1234
                        - generic [ref=e338]: 🟢 Safe Liquidity
                      - generic [ref=e339]:
                        - generic [ref=e340]:
                          - generic [ref=e341]: Available
                          - generic [ref=e342]: ₹42,500
                        - generic [ref=e343]:
                          - generic [ref=e344]: SIPs
                          - generic [ref=e345]: "-₹8,000"
                        - generic [ref=e346]:
                          - generic [ref=e347]: Cards
                          - generic [ref=e348]: "-₹0"
                        - generic [ref=e349]:
                          - generic [ref=e350]: Remaining
                          - generic [ref=e351]: ₹34,500
                      - generic [ref=e352]: ✓ All commitments covered
                    - generic [ref=e354]:
                      - generic [ref=e355]:
                        - generic [ref=e362]:
                          - generic [ref=e363]: Smart Current Account
                          - generic [ref=e364]: •••• 4510
                        - generic [ref=e365]: 🟢 Safe Liquidity
                      - generic [ref=e366]:
                        - generic [ref=e367]:
                          - generic [ref=e368]: Available
                          - generic [ref=e369]: ₹32,150
                        - generic [ref=e370]:
                          - generic [ref=e371]: SIPs
                          - generic [ref=e372]: "-₹6,500"
                        - generic [ref=e373]:
                          - generic [ref=e374]: Cards
                          - generic [ref=e375]: "-₹0"
                        - generic [ref=e376]:
                          - generic [ref=e377]: Remaining
                          - generic [ref=e378]: ₹25,650
                      - generic [ref=e379]: ✓ All commitments covered
                    - generic [ref=e381]:
                      - generic [ref=e382]:
                        - generic [ref=e389]:
                          - generic [ref=e390]: Flexi Overdraft
                          - generic [ref=e391]: •••• 9122
                        - generic [ref=e392]: Payment Risk (Credit Card + SIP combined)
                      - generic [ref=e393]:
                        - generic [ref=e394]:
                          - generic [ref=e395]: Available
                          - generic [ref=e396]: "-₹5,000"
                        - generic [ref=e397]:
                          - generic [ref=e398]: SIPs
                          - generic [ref=e399]: "-₹0"
                        - generic [ref=e400]:
                          - generic [ref=e401]: Cards
                          - generic [ref=e402]: "-₹0"
                        - generic [ref=e403]:
                          - generic [ref=e404]: Remaining
                          - generic [ref=e405]: "-₹5,000"
                      - generic [ref=e406]:
                        - generic [ref=e407]: "Shortfall: ₹5,000"
                        - button "Top Up Bank" [ref=e408] [cursor=pointer]
                    - generic [ref=e413]:
                      - generic [ref=e414]:
                        - generic [ref=e421]:
                          - generic [ref=e422]: Family Emergency Savings
                          - generic [ref=e423]: •••• 7019
                        - generic [ref=e424]: 🟢 Safe Liquidity
                      - generic [ref=e425]:
                        - generic [ref=e426]:
                          - generic [ref=e427]: Available
                          - generic [ref=e428]: ₹35,200
                        - generic [ref=e429]:
                          - generic [ref=e430]: SIPs
                          - generic [ref=e431]: "-₹5,000"
                        - generic [ref=e432]:
                          - generic [ref=e433]: Cards
                          - generic [ref=e434]: "-₹0"
                        - generic [ref=e435]:
                          - generic [ref=e436]: Remaining
                          - generic [ref=e437]: ₹30,200
                      - generic [ref=e438]: ✓ All commitments covered
              - generic [ref=e440]:
                - generic [ref=e441]:
                  - generic [ref=e442]: "High Priority: 1 Overdue Payment"
                  - generic [ref=e447]:
                    - generic [ref=e448]:
                      - generic [ref=e449]:
                        - generic [ref=e450]: Airtel Axis Card
                        - generic [ref=e451]: (•••• 6720)
                        - generic [ref=e452]: PARENT
                      - generic [ref=e453]:
                        - generic [ref=e454]: ₹15,200
                        - generic [ref=e455]: •
                        - generic [ref=e456]: "2 days overdue (Due: 25 Dec 2026)"
                    - button "Pay Bill Now" [ref=e457] [cursor=pointer]
                - generic [ref=e462]:
                  - generic [ref=e463]:
                    - heading "Upcoming Payment Deadlines" [level=3] [ref=e468]
                    - generic [ref=e469]: 5 active bills
                  - generic [ref=e470]:
                    - generic [ref=e471]:
                      - generic [ref=e476]:
                        - generic [ref=e477]:
                          - generic [ref=e478]: Airtel Axis Card
                          - generic [ref=e479]: •••• 6720
                          - generic [ref=e480]: Parent
                          - generic [ref=e481]: "Paid by: Me"
                        - generic [ref=e482]:
                          - generic [ref=e483]:
                            - text: "Due:"
                            - strong [ref=e484]: 25 Dec 2026
                          - generic [ref=e485]: •
                          - generic [ref=e486]: 2d overdue
                      - generic [ref=e487]:
                        - generic [ref=e488]: ₹15,200
                        - button "Pay Bill" [ref=e490] [cursor=pointer]
                    - generic [ref=e495]:
                      - generic [ref=e500]:
                        - generic [ref=e501]:
                          - generic [ref=e502]: SBI SimplyCLICK
                          - generic [ref=e503]: •••• 3914
                          - generic [ref=e504]: Parent
                          - generic [ref=e505]: "Paid by: Parent"
                        - generic [ref=e506]:
                          - generic [ref=e507]:
                            - text: "Due:"
                            - strong [ref=e508]: 30 Dec 2026
                          - generic [ref=e509]: •
                          - generic [ref=e510]: Due in 3 days
                      - generic [ref=e511]:
                        - generic [ref=e512]: ₹8,500
                        - button "Pay Bill" [ref=e514] [cursor=pointer]
                    - generic [ref=e519]:
                      - generic [ref=e524]:
                        - generic [ref=e525]:
                          - generic [ref=e526]: HDFC Regalia Gold
                          - generic [ref=e527]: •••• 4192
                          - generic [ref=e528]: Self
                          - generic [ref=e529]: "Paid by: Me"
                        - generic [ref=e530]:
                          - generic [ref=e531]:
                            - text: "Due:"
                            - strong [ref=e532]: 1 Jan 2027
                          - generic [ref=e533]: •
                          - generic [ref=e534]: Due in 5 days
                      - generic [ref=e535]:
                        - generic [ref=e536]: ₹38,420
                        - button "Pay Bill" [ref=e538] [cursor=pointer]
                    - generic [ref=e543]:
                      - generic [ref=e548]:
                        - generic [ref=e549]:
                          - generic [ref=e550]: Amazon Pay ICICI
                          - generic [ref=e551]: •••• 5766
                          - generic [ref=e552]: Self
                          - generic [ref=e553]: "Paid by: Me"
                        - generic [ref=e554]:
                          - generic [ref=e555]:
                            - text: "Due:"
                            - strong [ref=e556]: 7 Jan 2027
                          - generic [ref=e557]: •
                          - generic [ref=e558]: Due in 11 days
                      - generic [ref=e559]:
                        - generic [ref=e560]: ₹14,500
                        - button "Pay Bill" [ref=e562] [cursor=pointer]
                    - generic [ref=e567]:
                      - generic [ref=e572]:
                        - generic [ref=e573]:
                          - generic [ref=e574]: ICICI Sapphiro
                          - generic [ref=e575]: •••• 8803
                          - generic [ref=e576]: Self
                          - generic [ref=e577]: "Paid by: Me"
                        - generic [ref=e578]:
                          - generic [ref=e579]:
                            - text: "Due:"
                            - strong [ref=e580]: 7 Jan 2027
                          - generic [ref=e581]: •
                          - generic [ref=e582]: Due in 11 days
                      - generic [ref=e583]:
                        - generic [ref=e584]: ₹21,955
                        - button "Pay Bill" [ref=e586] [cursor=pointer]
                    - generic [ref=e591]:
                      - generic [ref=e596]:
                        - generic [ref=e597]:
                          - generic [ref=e598]: SBI Cashback 5%
                          - generic [ref=e599]: •••• 1048
                          - generic [ref=e600]: Self
                          - generic [ref=e601]: "Paid by: Me"
                        - generic [ref=e602]:
                          - generic [ref=e603]:
                            - text: "Due:"
                            - strong [ref=e604]: 14 Jan 2027
                          - generic [ref=e605]: •
                          - generic [ref=e606]: Credit Balance
                      - generic [ref=e607]:
                        - generic [ref=e608]: ₹1,200 Credit Balance
                        - button "Record" [ref=e610] [cursor=pointer]
              - generic [ref=e615]:
                - generic [ref=e616]:
                  - generic [ref=e617]:
                    - heading "Portfolio Breakdown & Responsibility" [level=3] [ref=e618]
                    - paragraph [ref=e625]: Categorized by legal card ownership
                  - generic [ref=e626]:
                    - button "By Legal Owner" [ref=e627] [cursor=pointer]
                    - button "By Payment Responsibility" [ref=e628] [cursor=pointer]
                - generic [ref=e629]:
                  - generic [ref=e630]:
                    - generic [ref=e631]:
                      - generic [ref=e632]: My Cards (Self)
                      - generic [ref=e633]: 4 Cards
                    - generic [ref=e634]:
                      - generic [ref=e635]: Total Outstanding
                      - generic [ref=e636]: ₹73,675
                    - generic [ref=e637]:
                      - generic [ref=e638]:
                        - generic: Limit Exposure
                        - generic [ref=e639]:
                          - generic [ref=e640]: "Limit: ₹6,70,000"
                          - generic [ref=e641]: 11.0%
                      - progressbar "Limit Exposure" [ref=e642]
                    - generic [ref=e644]:
                      - generic [ref=e645]:
                        - text: "Available:"
                        - strong [ref=e646]: ₹5,96,325
                      - generic [ref=e647]: 11% Utilized
                  - generic [ref=e648]:
                    - generic [ref=e649]:
                      - generic [ref=e650]: Parent's Cards
                      - generic [ref=e651]: 2 Cards
                    - generic [ref=e652]:
                      - generic [ref=e653]: Total Outstanding
                      - generic [ref=e654]: ₹23,700
                    - generic [ref=e655]:
                      - generic [ref=e656]:
                        - generic: Limit Exposure
                        - generic [ref=e657]:
                          - generic [ref=e658]: "Limit: ₹3,90,000"
                          - generic [ref=e659]: 6.1%
                      - progressbar "Limit Exposure" [ref=e660]
                    - generic [ref=e662]:
                      - generic [ref=e663]:
                        - text: "Available:"
                        - strong [ref=e664]: ₹3,66,300
                      - generic [ref=e665]: 6.08% Utilized
                  - generic [ref=e666]:
                    - generic [ref=e667]:
                      - generic [ref=e668]: Other / Family Cards
                      - generic [ref=e669]: 0 Cards
                    - generic [ref=e670]:
                      - generic [ref=e671]: Total Outstanding
                      - generic [ref=e672]: ₹0
                    - generic [ref=e673]:
                      - generic [ref=e674]:
                        - generic: Limit Exposure
                        - generic [ref=e675]:
                          - generic [ref=e676]: "Limit: ₹2,50,000"
                          - generic [ref=e677]: 0.0%
                      - progressbar "Limit Exposure" [ref=e678]
                    - generic [ref=e679]:
                      - generic [ref=e680]:
                        - text: "Available:"
                        - strong [ref=e681]: ₹2,50,000
                      - generic [ref=e682]: 0% Utilized
              - generic [ref=e683]:
                - generic [ref=e684]:
                  - generic [ref=e685]:
                    - heading "Credit Utilization Trend" [level=3] [ref=e686]
                    - paragraph [ref=e690]: Portfolio credit limit exposure history over selected horizon
                  - generic [ref=e691]:
                    - button "30D" [ref=e692] [cursor=pointer]
                    - button "90D" [ref=e693] [cursor=pointer]
                    - button "6M" [ref=e694] [cursor=pointer]
                    - button "1Y" [ref=e695] [cursor=pointer]
                - generic [ref=e696]:
                  - generic [ref=e697]:
                    - generic [ref=e698]: Current Exposure
                    - generic [ref=e699]: 12.02%
                    - text: Healthy (<30%)
                  - generic [ref=e700]:
                    - generic [ref=e701]: Average (30D)
                    - generic [ref=e702]: 11.1%
                    - text: Healthy (<30%)
                  - generic [ref=e703]:
                    - generic [ref=e704]: Peak Recorded
                    - generic [ref=e705]: 12.02%
                    - text: Highest ratio
                  - generic [ref=e706]:
                    - generic [ref=e707]: Credit Pool
                    - generic [ref=e708]: ₹8,10,000
                    - text: Total Deduplicated
                - generic [ref=e709]:
                  - generic [ref=e710]:
                    - generic [ref=e711]: Exposure Progression
                    - generic [ref=e713]:
                      - button "Trend" [ref=e714] [cursor=pointer]
                      - button "Bars" [ref=e715] [cursor=pointer]
                  - application [ref=e719]:
                    - generic [ref=e734]:
                      - generic [ref=e735]:
                        - generic [ref=e736]: 30d ago
                        - generic [ref=e738]: 27 Dec
                      - generic [ref=e740]:
                        - generic [ref=e741]: 0%
                        - generic [ref=e743]: 9%
                        - generic [ref=e745]: 18%
                        - generic [ref=e747]: 27%
                        - generic [ref=e749]: 35%
                      - generic [ref=e751]: 30% Safe
                - generic [ref=e752]: "* Utilization guidelines: <30% Healthy • 30–50% Moderate • 50–75% High • >75% Critical"
              - generic [ref=e754]:
                - generic [ref=e755]:
                  - generic [ref=e756]:
                    - heading "Shared Limit Pools" [level=3] [ref=e757]
                    - paragraph [ref=e763]: Combined credit limits shared across multiple cards from the same issuer
                  - button "New Pool" [ref=e764] [cursor=pointer]
                - generic [ref=e768]:
                  - generic [ref=e769]:
                    - generic [ref=e770]:
                      - generic [ref=e771]:
                        - generic [ref=e772]: ICICI Merged Limit Pool
                        - generic [ref=e773]: ICICI Bank
                      - generic [ref=e774]: 2 Linked Cards
                    - button "Edit Shared Pool" [ref=e775] [cursor=pointer]
                  - generic [ref=e778]:
                    - generic [ref=e779]:
                      - generic [ref=e780]: Shared Limit
                      - generic [ref=e781]: ₹2,50,000
                    - generic [ref=e782]:
                      - generic [ref=e783]: Combined Dues
                      - generic [ref=e784]: ₹36,455
                    - generic [ref=e785]:
                      - generic [ref=e786]: Available
                      - generic [ref=e787]: ₹2,13,545
                  - generic [ref=e788]:
                    - generic [ref=e789]:
                      - generic [ref=e790]: Pool Utilization
                      - generic [ref=e791]: 14.58% • Healthy (<30%)
                    - progressbar "Progress" [ref=e793]
                  - generic [ref=e795]:
                    - generic [ref=e796]: "Member Cards in this Pool:"
                    - generic [ref=e797]:
                      - generic [ref=e798] [cursor=pointer]:
                        - generic [ref=e799]:
                          - generic [ref=e802]: Amazon Pay ICICI
                          - generic [ref=e803]: •••• 5766
                        - generic [ref=e804]: ₹14,500
                      - generic [ref=e805] [cursor=pointer]:
                        - generic [ref=e806]:
                          - generic [ref=e809]: ICICI Sapphiro
                          - generic [ref=e810]: •••• 8803
                        - generic [ref=e811]: ₹21,955
              - generic [ref=e812]:
                - generic [ref=e813]:
                  - generic [ref=e814]:
                    - heading "All Credit Cards" [level=2] [ref=e816]
                    - paragraph [ref=e817]: Managing 6 cards across portfolios
                  - button "+ Add Card" [ref=e818] [cursor=pointer]
                - generic [ref=e822]:
                  - textbox "Search by card name, bank, last 4 digits, owner..." [ref=e827]
                  - button "Highest Outstanding · Sort by exposure amount" [ref=e830] [cursor=pointer]:
                    - generic [ref=e832]:
                      - generic [ref=e833]: Highest Outstanding
                      - generic [ref=e834]: · Sort by exposure amount
                - generic [ref=e837]:
                  - button "All Active (6)" [ref=e838] [cursor=pointer]
                  - button "My Cards (4)" [ref=e839] [cursor=pointer]
                  - button "Parent's (2)" [ref=e840] [cursor=pointer]
                  - button "I Pay / Manage" [ref=e841] [cursor=pointer]
                  - button "Due Soon" [ref=e842] [cursor=pointer]
                  - button "Overdue" [ref=e843] [cursor=pointer]
                  - button "Shared Pools" [ref=e844] [cursor=pointer]
                  - button "Archived (0)" [ref=e845] [cursor=pointer]
                - generic [ref=e846]:
                  - generic [ref=e847]:
                    - generic [ref=e849] [cursor=pointer]:
                      - generic [ref=e850]:
                        - generic [ref=e851]: HDFC BANK
                        - generic [ref=e856]: REGALIA GOLD
                      - generic [ref=e857]:
                        - heading "Regalia Gold Metal" [level=4] [ref=e858]
                        - generic [ref=e859]: Regalia Gold Edition
                      - generic [ref=e860]: •••• 4192
                      - generic [ref=e877]:
                        - generic [ref=e878]:
                          - generic [ref=e879]: Cardholder
                          - generic [ref=e880]: ADITYA VERMA
                        - generic [ref=e881]:
                          - generic [ref=e882]: Valid Thru
                          - text: 08/29
                        - generic "VISA" [ref=e884]
                    - generic [ref=e886]:
                      - generic [ref=e888]:
                        - generic [ref=e889]: "Owner: Self"
                        - generic [ref=e890]: "Paid By: Me"
                      - button "Card Actions" [ref=e892] [cursor=pointer]
                    - generic [ref=e897]:
                      - generic [ref=e898]:
                        - generic [ref=e899]: Current Outstanding
                        - generic [ref=e900]: ₹38,420
                      - generic [ref=e902]:
                        - generic [ref=e903]: Available Limit
                        - generic [ref=e904]: ₹2,61,580
                    - generic [ref=e906]:
                      - generic [ref=e907]:
                        - generic [ref=e908]: Credit Utilization
                        - generic [ref=e909]:
                          - generic [ref=e910]: "Limit: ₹3,00,000"
                          - generic [ref=e911]: 12.8%
                      - progressbar "Credit Utilization" [ref=e912]
                    - generic [ref=e914]:
                      - generic [ref=e915]:
                        - generic [ref=e916]: "Statement:"
                        - generic [ref=e917]: 12th
                      - generic [ref=e918]: Due in 5 days
                    - generic [ref=e922]:
                      - button "Pay Bill" [ref=e923] [cursor=pointer]
                      - button "Update Dues" [ref=e928] [cursor=pointer]
                  - generic [ref=e932]:
                    - generic [ref=e934] [cursor=pointer]:
                      - generic [ref=e935]:
                        - generic [ref=e937]:
                          - generic [ref=e938]: i
                          - generic [ref=e939]: ICICI Bank
                        - generic [ref=e940]: SAPPHIRO
                      - generic [ref=e941]:
                        - heading "Sapphiro Premium" [level=4] [ref=e942]
                        - generic [ref=e943]: Sapphiro Premium
                      - generic [ref=e944]: •••• 8803
                      - generic [ref=e961]:
                        - generic:
                          - generic: Cardholder
                          - generic: ADITYA VERMA
                        - generic [ref=e962]:
                          - generic [ref=e963]: Valid Thru
                          - text: 11/28
                        - generic "Mastercard" [ref=e965]: mastercard
                    - generic [ref=e970]:
                      - generic [ref=e972]:
                        - generic [ref=e973]: "Owner: Self"
                        - generic [ref=e974]: "Paid By: Me"
                      - button "Card Actions" [ref=e976] [cursor=pointer]
                    - generic [ref=e981]:
                      - generic [ref=e982]: ICICI Merged Limit Pool
                      - generic [ref=e988]: Shared Pool
                    - generic [ref=e989]:
                      - generic [ref=e990]:
                        - generic [ref=e991]: Current Outstanding
                        - generic [ref=e992]: ₹21,955
                      - generic [ref=e994]:
                        - generic [ref=e995]: Available Limit
                        - generic [ref=e996]: ₹2,28,045
                    - generic [ref=e998]:
                      - generic [ref=e999]:
                        - generic [ref=e1000]: Credit Utilization
                        - generic [ref=e1001]:
                          - generic [ref=e1002]: "Limit: ₹2,50,000"
                          - generic [ref=e1003]: 8.8%
                      - progressbar "Credit Utilization" [ref=e1004]
                    - generic [ref=e1006]:
                      - generic [ref=e1007]:
                        - generic [ref=e1008]: "Statement:"
                        - generic [ref=e1009]: 18th
                      - generic [ref=e1010]: Due in 11 days
                    - generic [ref=e1014]:
                      - button "Pay Bill" [ref=e1015] [cursor=pointer]
                      - button "Update Dues" [ref=e1020] [cursor=pointer]
                  - generic [ref=e1024]:
                    - generic [ref=e1026] [cursor=pointer]:
                      - generic [ref=e1027]:
                        - generic [ref=e1028]: AXIS BANK
                        - generic [ref=e1033]: airtel
                      - generic [ref=e1034]:
                        - heading "Airtel Axis Card" [level=4] [ref=e1035]
                        - generic [ref=e1036]: Airtel 25% Utility Cashback
                      - generic [ref=e1037]: •••• 6720
                      - generic [ref=e1054]:
                        - generic:
                          - generic: Cardholder
                          - generic: RAMESH VERMA
                        - generic [ref=e1055]:
                          - generic [ref=e1056]: Valid Thru
                          - text: 01/28
                        - generic "Mastercard" [ref=e1058]: mastercard
                    - generic [ref=e1063]:
                      - generic [ref=e1065]:
                        - generic [ref=e1066]: "Owner: Parent"
                        - generic [ref=e1067]: "Paid By: Me"
                      - button "Card Actions" [ref=e1069] [cursor=pointer]
                    - generic [ref=e1074]:
                      - generic [ref=e1075]:
                        - generic [ref=e1076]: Current Outstanding
                        - generic [ref=e1077]: ₹15,200
                      - generic [ref=e1079]:
                        - generic [ref=e1080]: Available Limit
                        - generic [ref=e1081]: ₹64,800
                    - generic [ref=e1083]:
                      - generic [ref=e1084]:
                        - generic [ref=e1085]: Credit Utilization
                        - generic [ref=e1086]:
                          - generic [ref=e1087]: "Limit: ₹80,000"
                          - generic [ref=e1088]: 19.0%
                      - progressbar "Credit Utilization" [ref=e1089]
                    - generic [ref=e1091]:
                      - generic [ref=e1092]:
                        - generic [ref=e1093]: "Statement:"
                        - generic [ref=e1094]: 5th
                      - generic [ref=e1095]: Overdue by 2d
                    - generic [ref=e1099]:
                      - button "Pay Bill" [ref=e1100] [cursor=pointer]
                      - button "Update Dues" [ref=e1105] [cursor=pointer]
                  - generic [ref=e1109]:
                    - generic [ref=e1111] [cursor=pointer]:
                      - generic [ref=e1112]:
                        - generic [ref=e1114]:
                          - generic [ref=e1115]: i
                          - generic [ref=e1116]: ICICI Bank
                        - generic [ref=e1117]: amazonpay
                      - generic [ref=e1122]:
                        - heading "Amazon Pay ICICI" [level=4] [ref=e1123]
                        - generic [ref=e1124]: Amazon Pay 5% Unlimited
                      - generic [ref=e1125]: •••• 5766
                      - generic [ref=e1142]:
                        - generic [ref=e1143]:
                          - generic [ref=e1144]: Cardholder
                          - generic [ref=e1145]: ADITYA VERMA
                        - generic [ref=e1146]:
                          - generic [ref=e1147]: Valid Thru
                          - text: 04/30
                        - generic "VISA" [ref=e1149]
                    - generic [ref=e1151]:
                      - generic [ref=e1153]:
                        - generic [ref=e1154]: "Owner: Self"
                        - generic [ref=e1155]: "Paid By: Me"
                      - button "Card Actions" [ref=e1157] [cursor=pointer]
                    - generic [ref=e1162]:
                      - generic [ref=e1163]: ICICI Merged Limit Pool
                      - generic [ref=e1169]: Shared Pool
                    - generic [ref=e1170]:
                      - generic [ref=e1171]:
                        - generic [ref=e1172]: Current Outstanding
                        - generic [ref=e1173]: ₹14,500
                      - generic [ref=e1175]:
                        - generic [ref=e1176]: Available Limit
                        - generic [ref=e1177]: ₹2,35,500
                    - generic [ref=e1179]:
                      - generic [ref=e1180]:
                        - generic [ref=e1181]: Credit Utilization
                        - generic [ref=e1182]:
                          - generic [ref=e1183]: "Limit: ₹2,50,000"
                          - generic [ref=e1184]: 5.8%
                      - progressbar "Credit Utilization" [ref=e1185]
                    - generic [ref=e1187]:
                      - generic [ref=e1188]:
                        - generic [ref=e1189]: "Statement:"
                        - generic [ref=e1190]: 20th
                      - generic [ref=e1191]: Due in 11 days
                    - generic [ref=e1195]:
                      - button "Pay Bill" [ref=e1196] [cursor=pointer]
                      - button "Update Dues" [ref=e1201] [cursor=pointer]
                  - generic [ref=e1205]:
                    - generic [ref=e1207] [cursor=pointer]:
                      - generic [ref=e1208]:
                        - generic [ref=e1209]: SBI Card
                        - generic [ref=e1215]: SIMPLYCLICK
                      - generic [ref=e1216]:
                        - heading "SimplyCLICK SBI Card" [level=4] [ref=e1217]
                        - generic [ref=e1218]: SimplyCLICK 10X Rewards
                      - generic [ref=e1219]: •••• 3914
                      - generic [ref=e1236]:
                        - generic [ref=e1237]:
                          - generic [ref=e1238]: Cardholder
                          - generic [ref=e1239]: RAMESH VERMA
                        - generic [ref=e1240]:
                          - generic [ref=e1241]: Valid Thru
                          - text: 09/27
                        - generic "VISA" [ref=e1243]
                    - generic [ref=e1245]:
                      - generic [ref=e1247]:
                        - generic [ref=e1248]: "Owner: Parent"
                        - generic [ref=e1249]: "Paid By: Parent"
                        - generic [ref=e1250]: Excluded from Net Worth
                      - button "Card Actions" [ref=e1252] [cursor=pointer]
                    - generic [ref=e1257]:
                      - generic [ref=e1258]:
                        - generic [ref=e1259]: Current Outstanding
                        - generic [ref=e1260]: ₹8,500
                      - generic [ref=e1262]:
                        - generic [ref=e1263]: Available Limit
                        - generic [ref=e1264]: ₹51,500
                    - generic [ref=e1266]:
                      - generic [ref=e1267]:
                        - generic [ref=e1268]: Credit Utilization
                        - generic [ref=e1269]:
                          - generic [ref=e1270]: "Limit: ₹60,000"
                          - generic [ref=e1271]: 14.2%
                      - progressbar "Credit Utilization" [ref=e1272]
                    - generic [ref=e1274]:
                      - generic [ref=e1275]:
                        - generic [ref=e1276]: "Statement:"
                        - generic [ref=e1277]: 10th
                      - generic [ref=e1278]: Due in 3 days
                    - generic [ref=e1283]:
                      - button "Pay Bill" [ref=e1284] [cursor=pointer]
                      - button "Update Dues" [ref=e1289] [cursor=pointer]
                  - generic [ref=e1293]:
                    - generic [ref=e1295] [cursor=pointer]:
                      - generic [ref=e1296]:
                        - generic [ref=e1297]: SBI Card
                        - generic [ref=e1303]: 5% CASHBACK
                      - generic [ref=e1304]:
                        - heading "Cashback 5% Online" [level=4] [ref=e1305]
                        - generic [ref=e1306]: Cashback 5% Online
                      - generic [ref=e1307]: •••• 1048
                      - generic [ref=e1324]:
                        - generic [ref=e1325]:
                          - generic [ref=e1326]: Cardholder
                          - generic [ref=e1327]: ADITYA VERMA
                        - generic [ref=e1328]:
                          - generic [ref=e1329]: Valid Thru
                          - text: 06/29
                        - generic "VISA" [ref=e1331]
                    - generic [ref=e1333]:
                      - generic [ref=e1335]:
                        - generic [ref=e1336]: "Owner: Self"
                        - generic [ref=e1337]: "Paid By: Me"
                      - button "Card Actions" [ref=e1339] [cursor=pointer]
                    - generic [ref=e1344]:
                      - generic [ref=e1345]:
                        - generic [ref=e1346]: Credit Balance (Refund)
                        - generic [ref=e1347]: ₹1,200 Credit
                      - generic [ref=e1349]:
                        - generic [ref=e1350]: Available Limit
                        - generic [ref=e1351]: ₹1,21,200
                    - generic [ref=e1353]:
                      - generic [ref=e1354]:
                        - generic [ref=e1355]: Credit Utilization
                        - generic [ref=e1356]:
                          - generic [ref=e1357]: "Limit: ₹1,20,000"
                          - generic [ref=e1358]: 0.0%
                      - progressbar "Credit Utilization" [ref=e1359]
                    - generic [ref=e1360]:
                      - generic [ref=e1361]:
                        - generic [ref=e1362]: "Statement:"
                        - generic [ref=e1363]: 25th
                      - generic [ref=e1364]: Due in 18 days
                    - generic [ref=e1368]:
                      - button "Pay Bill" [ref=e1369] [cursor=pointer]
                      - button "Update Dues" [ref=e1374] [cursor=pointer]
      - dialog "Welcome to Afinity" [ref=e1378]:
        - generic [active] [ref=e1380]:
          - generic [ref=e1381]:
            - generic [ref=e1382]:
              - heading "Welcome to Afinity" [level=3] [ref=e1383]
              - paragraph [ref=e1384]: Track • Analyze • Grow — Your Private Financial Command Center
            - button "Close dialog" [ref=e1385] [cursor=pointer]
          - generic [ref=e1390]:
            - generic [ref=e1397]:
              - generic [ref=e1403]:
                - generic [ref=e1404]: Step 1 of 5
                - heading "100% Local-First & Private" [level=3] [ref=e1405]
              - paragraph [ref=e1406]: Afinity stores all accounts, cards, balances, and history locally inside your browser’s IndexedDB vault. No server database is required.
              - generic [ref=e1407]: Zero registration, zero passwords, and zero tracking.
            - generic [ref=e1412]: Afinity never asks for Bank logins, OTPs, UPI PINs, or broker passwords.
            - generic [ref=e1417]:
              - button "Skip Tour" [ref=e1418] [cursor=pointer]
              - button "Next Step" [ref=e1419] [cursor=pointer]
  - generic [aria-hidden] [ref=e1423]: Dec 24
```

# Test source

```ts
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
  84  |     ).toEqual([]);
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
> 132 |       await page.setViewportSize({ width: vp.width, height: vp.height });
      |                  ^ Error: page.setViewportSize: Test timeout of 30000ms exceeded.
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
  185 | 
  186 |   test('Task 20.6: switches theme presets, persists after reload, and supports legacy dark/light', async ({ page }) => {
  187 |     await page.goto('/#/');
  188 |     await waitForAppReady(page);
  189 | 
  190 |     // Legacy stored values bootstrap without flash
  191 |     await page.evaluate(() => localStorage.setItem('afinity_theme', 'light_contrast'));
  192 |     await page.reload();
  193 |     await waitForAppReady(page);
  194 |     await expect(page.locator('html')).toHaveAttribute('data-theme', 'high_contrast_light');
  195 |     await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'light');
  196 | 
  197 |     // Open Settings → Appearance Studio
  198 |     const settingsBtn = page.locator('#header-settings-btn, button[aria-label*="Settings" i]').first();
  199 |     if ((await settingsBtn.count()) > 0) {
  200 |       await settingsBtn.click();
  201 |       await page.locator('#appearance-studio').waitFor({ state: 'visible', timeout: 10_000 });
  202 |       await expect(page.locator('#appearance-live-preview')).toContainText('illustrative only');
  203 | 
  204 |       const presets = [
  205 |         'titanium_dark',
  206 |         'midnight_amoled',
  207 |         'royal_sapphire',
  208 |         'emerald_wealth',
  209 |         'luxury_gold',
  210 |         'graphite_silver',
  211 |         'aurora_violet',
  212 |         'pearl_light',
  213 |         'high_contrast_light',
  214 |       ];
  215 |       for (const id of presets) {
  216 |         const selector =
  217 |           id === 'titanium_dark'
  218 |             ? '#settings-theme-dark-btn'
  219 |             : id === 'pearl_light'
  220 |             ? '#settings-theme-light-btn'
  221 |             : `#settings-theme-${id}-btn`;
  222 |         await page.locator(selector).click();
  223 |         await expect(page.locator('html')).toHaveAttribute('data-theme', id);
  224 |       }
  225 | 
  226 |       // Custom accent, font scale, density, card style
  227 |       await page.locator('#appearance-tab-style').click();
  228 |       await page.locator('#accent-preset-emerald').click();
  229 |       await page.locator('#appearance-custom-accent-input').fill('#8b5cf6');
  230 |       await page.locator('#appearance-apply-accent-btn').click();
  231 |       await page.locator('#font-scale-large').click();
  232 |       await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'large');
```