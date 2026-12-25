# New Rise

## Farm guide

Open **Guide** on the farm or in a menu, or press **/** on the map. Try **bread** to find the bakery plan, **carrot** to open the exact seed card, or **sprinkler** to find both the plan and sprinklers on your farm. Use **Manage** to open a building directly or **Find** to move the camera. The back arrow returns to your previous page and restores your search.

Building plans show materials, unlock levels and utility requirements. Open a workshop to check ingredients, batch time, delivery rules and utilities. The ingredient buttons take you to sources for missing goods. For a powered workshop, manual batches can still run when the automatic production line is offline.

## Underground utilities

Try the [level 2 utilities farm](http://127.0.0.1:5230/?utilities). This separate save starts with a wind generator, river pump, sprinkler and dry crops. Open **Utilities** beside Build or press **U**. Choose **Cable**, drag from Wind to Pump and confirm 5 gold. Choose **Main**, drag from Pump to Sprinkler and confirm 8 gold. Press **Q** to see both goals.

- **Inspect** lets you pan and select buildings. Use Shift-drag to pan while drawing. Click **Bend** to flip a corner, then confirm or cancel. **Power** and **Water** isolate layers. **Remove cable** and **Remove pipe** preserve the other layer and everything above ground.
- Cables and small pipes cost 1 gold per tile. A main costs 2 gold, or 1 to upgrade an existing pipe. A switch or valve costs 3 gold. Use its tool again to toggle it for free. Connect through the dot at the center of each building. Only shared edges connect. Roads, fields, fences and buildings can sit over either line.
- Drag **Cable** between building dots to check the circuit before paying. The preview shows the current power supply, projected demand, and spare or missing kW. A check marks a powered destination and a cross flags a building that would lack power. Hover over a cable or select **Inspect** for repair advice. Use **Switch** on a red switch to turn it on. Orange signals overload on an installed circuit, gray means no active supply. The forecast uses current conditions and flags temporary battery or backup support.
- Only connected sources feed a circuit. Wind varies with weather, solar stops at night and batteries store surplus. Automatic backup generators consume 1 timber per minute when the circuit needs additional capacity. Existing paid batches finish during an outage. New automatic batches wait for service. Manual batches remain available.
- Water comes from a powered river pump within two tiles of water, a hand well, a gravity tank or a rain collector. Small pipes reach eight tiles. While dragging, blue shows the section in reach, a gold 8 marks the limit, and red crosses show where the water stops. Gray indicates no connected source. Hover over a pipe or use **Inspect** to see the cause and repair. Drag **Main** over existing small pipes to upgrade them for 1 gold per tile. Mains preserve the remaining pressure. Towers store surplus water. The reserve is available only to Essential consumers. Choose a device to set its priority or sprinkler hours. Water treatment speeds up food processing on the connected network.
- Existing farms keep their surface buildings. Wire old automated workshops and connect sprinklers, troughs and greenhouses before relying on them. Blue and yellow show supplied lines, gray means idle, orange signals overload and red indicates a fault or a closed control. Click **Find** on a warning to locate it.

Run `npm run test:utilities` against a running local server to exercise construction, reloads, quests and a 100×100 utility benchmark in an isolated Opera GX profile. Set `NEW_RISE_TEST_URL` to the server address with a trailing slash if it differs from the default.

## Village management and local testing

Open **Manage → Village** or press **M** and choose **Village**. A separate [supply farm](http://127.0.0.1:5230/?supply) starts at barn level 9 with two haulers, power and a working bread route. Its save is separate from the ordinary farm and the original tour.

- **Build → Village** contains 18 buildings. Utility supplies are also grouped under **Build → Utilities**. Choose **Delivery rules** on a workshop to connect it after its current batches and sales finish. Existing unconnected workshops keep their normal barn supply.
- **Freight** shows inventories, requests and haulers. Connect a granary, grain mill, bakery and stall. Set the mill to send flour to the bakery and the bakery to send bread to the stall. Supply eggs from the barn or cold store. Workers walk to both ends of each shipment. Leave at least one accessible tile beside each building. The Priority brush sets delivery priority. To empty a store, use **Return goods & disconnect** with a hauler on duty.
- **Staff** includes training, six daily time blocks and one-day hires. A day lasts 30 minutes of farm time. Permanent workers still need cottages. Schedule a meal with a kitchen and wheat in the barn, rest at a lounge or cottage, and social time at the square.
- **Research** requires a completed farm office. **Utilities** shows supply, demand and warnings. Select Power or Water to isolate a network. Choose Find on a warning to see the building, its inputs and a suggested fix. Tools jumps to Cable, Pipe and Main. Expand Switches, valves & removal for maintenance or Storage & water reserve for reserve settings. Guide walks through the first sprinkler connection.
- At normal zoom, small lightning and water symbols show missing building inputs. Build plans show requirements, and My buildings shows which inputs are on, off or paused. A pump supplies water through its outlet.
- **Trade** offers a daily contract at each trading post. A hauler must bring the goods. Complete contracts or hold festivals to increase village reputation and export rewards.

## Utility controls

- **Smart connect** on a building input previews a route using existing lines and the minimum main upgrades for pressure. Check the price, source and service forecast before confirming. It tries one alternate supplier if the first route leaves a building without service. Separate inputs are connected individually.
- **Trace route** shows an installed path back to a source. Closing a control or removing a line previews affected customers, including sprinklers downstream of a pump. The preview uses current conditions and a two-second dispatch forecast.
- **Utility districts** colors lines by district. Shared is the default for existing farms. Residential, Farming and Production require their own supply. Set a district for new lines or inspect a line and choose **Move circuit**. Closed fittings mark boundaries and stay in the original district.
- **Well or sprinkler?** A level-one well waters a 3×3 square without a connection. It can also supply 4 L/min through pipes, enough for one standard sprinkler. A standard sprinkler waters 7×7 using 4 L/min and needs no cable. At Barn 5, the industrial sprinkler waters 11×11 using 10 L/min and 3 kW. Each upgrade extends reach by one tile on every side. The square includes the building itself. Check existing fields for dry outer rows after the well range change.
- **Irrigation** on a sprinkler or channel offers smart, smart morning and smart evening schedules. They pause in rain and when nearby crops and fruit trees have enough water. Existing schedules are unchanged.
- **Storage & water reserve** estimates how long each circuit can sustain current use at its current generation. **Daily usage** charts the last seven recorded farm days from simulation samples, with no offline catch-up.
- **Utility upgrades** apply farm-wide. Barn 3 unlocks high-flow pumps (140 gold), Barn 4 unlocks reinforced pipes (200 gold), and Barn 5 unlocks turbine tuning (260 gold).

## Hosted game

Run `npm run build` and serve `dist/` over HTTPS. Vercel builds this directory automatically. The game runs on the player's device. The hosted game saves in IndexedDB for this browser profile and site address. It has no shared accounts or automatic sync. Clearing site data or closing a private session can erase progress.

To copy a local farm, open **Settings → Export farm** in the desktop game. On the hosted site, open **Settings → Import farm** and choose your own `.newrise` file. Export any existing hosted farm first. Import replaces the active hosted farm and leaves the local SQLite farm alone.

Run `npm run test:online` with Opera GX installed on Windows to check a fresh farm, a seed purchase, autosave checkpoints and a file round trip. Set `NEW_RISE_ONLINE_URL` to test a deployed copy instead of the local build. This test uses an isolated browser profile.

## Local game

Use Node.js 24 and run `npm start` in this folder. Open [New Rise](http://127.0.0.1:5230/) in Opera GX. Keep the server running while playing.

- Use WASD or drag the land to pan. Use Shift-drag to pan with a farming tool selected. Scroll to zoom toward the pointer. Click the minimap to jump, **100 × 100 World** to see the boundary, or the crosshair to return to the barn.
- **Barn → Upgrade** takes 1 to 8 hours of open farm time, depending on the level. During the testing release, hosted farms finish upgrades immediately. Local farms use the timer unless you add `?instantBarn`. Gold, timber and stone costs apply once per upgrade. The fence starts at 20 × 20 and grows by 10 tiles per side with each upgrade, reaching 100 × 100 at level 9. The first load copies a previous 50 × 50 farm into the center and preserves its original save. A 3 × 3 footprint is reserved for the barn.
- **Plow → Restore grass** lets you click or drag to remove empty tilled soil for free. Planted crops are skipped. Automatic routines leave the grass alone until you plow there again. Plowing a new spot costs the usual 1 gold. The same tool is in **Build → Land care**.
- Choose **Plow** and click or drag across grass. Each new plowed tile costs 1 gold. **Plant → All seeds** lists all 40 varieties under Vegetables, Fruits, Field crops and Flowers, including empty packets. Buy one seed directly or choose **Qty…** to enter an amount, use the + and − buttons, or buy the maximum you can afford. The total and remaining gold appear before you buy. Pick a seed and click or drag across plowed plots. The tool skips occupied land and stops when the selected seeds run out. Each group of four plants represents one crop.
- After planting, drag **Water** across the soil. The blue drop means the crop is waiting. Each new planting or repeat picking needs one watering. Rain, wells, greenhouses and connected sprinklers do this automatically. Crops take 30–55 seconds longer per cycle. Plants already growing in an older save finish on their original schedule.
- Right-click to check growth. With **Harvest**, click a sparkling plot or drag through multiple ripe crops. Hold **Alt** and drag a box to harvest all ripe crops and fruit inside. Cucumber, green beans, bell pepper, chili, zucchini, blueberry, raspberry, roses, grapes, coffee and dragon fruit give three picks per seed. After the last pick the soil stays plowed. **Sell** opens the market. Its other tabs sell seeds, materials and decorations to you.
- Use **Place** to add decorations on grass, or choose **Put away** to return them to storage. Press Escape to cancel a tool.
- Click a tree or rock inside your fence or choose **Build → Gather**. Review the cost, time and reward, then choose **Clear**. Chopping a tree costs 3 gold and takes 10 seconds for 2 timber. Mining a rock costs 5 gold and takes 15 seconds for 2 stone.
- Jobs run together during active play. Assigned workers swing their tools beside the target, with a countdown above their heads. Direct clearing uses a tool and timer on the tile. Materials go to your barn automatically at completion. The obstacle can return after three minutes if you leave the tile empty.
- Plow drags skip obstacles. Fences and animal homes offer one clearing price for the obstacles under their foundations. Construction starts automatically when the last obstacle is gone. Keep the footprint open and the required materials available until then. Press Escape or click the tool hint to stop using a tool. Closing the price window before paying costs nothing.
- Open **Build** for roads, fences, wells and mills. Press R to rotate a fence before placing it. Click a structure to manage or dismantle it for a full material refund. A level-one well waters adjacent crops and trees, including diagonals. A mill processes three wheat in 30 seconds. Click it again to sell the flour for 90 gold.
- Click the mailbox beside the barn or the **Orders** shortcut. Each delivery takes the requested produce from storage and pays 35% above base value, rounded up. Gain 25 extra gold every 50 XP. At 08:00 each farm day the three requests change. Unfinished orders expire without taking produce, gold or XP. Skip a request to replace it without spending anything.
- Drag the mailbox with no tool selected, or choose **Move mailbox** from Orders or Build, then click open grass inside your fence. The mailbox location and requests survive reloads. Older saves are copied into a separate save slot.

## Managing a large farm

- In **Animals → Breed**, choose unrelated adults of the same species living together in a closed yard. Check the wheat cost, coat odds, traits and available space before pairing. Outcomes persist across reloads. Use **Welcome** when ready. A full home keeps the baby waiting safely. Babies grow up and parents recover in five minutes.
- Select an animal’s name to view relatives, mark favorites or rehome an eligible adult. Favorites stay out of automatic pairing and rehoming. Founding animals stay with the farm.
- Open an animal home, then **More options → Automatic breeding**. Assign a rancher to a pasture zone covering the building and give them a people-only gate. Choose a herd target, wheat reserve, approved parents and whether to feed, collect and welcome babies. A zero target leaves breeding and welcoming manual. Shared feed stations respect the largest wheat reserve.

| Barn | Animal     | Home          | Product                             | Wheat | Base breeding time |
| ---- | ---------- | ------------- | ----------------------------------- | ----- | ------------------ |
| 1    | Chicken    | Coop          | Egg                                 | 3     | 8 min              |
| 1    | Cow        | Livestock pen | Milk                                | 7     | 15 min             |
| 1    | Sheep      | Livestock pen | Wool                                | 5     | 12 min             |
| 2    | Duck       | Duck pond     | Duck egg                            | 4     | 9 min              |
| 3    | Goat       | Livestock pen | Goat milk                           | 6     | 14 min             |
| 4    | Rabbit     | Hutch         | Soft fiber                          | 4     | 10 min             |
| 5    | Pig        | Pigsty        | Truffle and fertilizer from rooting | 7     | 16 min             |
| 6    | Bee colony | Apiary        | Honey and wax                       | 5     | 18 min to split    |
| 7    | Horse      | Stable        | Delivery fare                       | 10    | 22 min             |

- One bee colony can split on its own. Bees visiting growing fruit can add one fruit per harvest. Adult horses hauling on a road give workers two extra cargo spaces for 30 seconds.
- Press **Q** or **O** for Farm quests. Complete an optional chapter per barn level for bonus gold. Completed goals stay checked when you move buildings. Completing a barn upgrade advances to the next chapter and collects any earned bonus. Open **Settings → Farm tools** for management shortcuts. Check today's accounts, worker activity, animal products, field assignments and production shortages. Select an alert to open the relevant controls. **/** searches for workers, zones, animals, crops and buildings. Results show the first 60 matches. Enter coordinates to narrow the list.
- In **Plant** or **Plow**, choose **Select box** or hold **Alt** while dragging. Review the eligible tiles and total seed or gold cost before confirming. Normal dragging still works. Middle-click a crop, decoration or building to reuse its tool.
- Open **Build → Layouts** to move a rectangle of empty soil, loose decorations and complete, finished buildings. Click the top corner of the destination. Occupied homes retain their assignments. Finish production and empty stations first. Copying builds fresh level-one structures and plows new soil at the shown cost. Crops, trees, loose decorations and occupants are excluded from copies.
- Choose designs in **Layouts** to mark a blueprint. Click a mark to remove it. Use **R** to turn a fence. Review and confirm the whole plan to pay and build. **Ctrl+Z** and **Ctrl+Y** undo and redo supported construction, dismantling, plowing and layout edits. Undo checks costs, occupants and tile changes before it applies. Drafts and history last for the current session. History retains up to 15 edits covering at most 20,000 tiles.
- **Manage** or **M** opens the [farm management panel](DISPATCH.md#farm-management). Inspect the map, check zone requirements, deploy workers, set rules or paint priorities. Press **Escape** to return to normal play. Overlays disappear while your rules and priorities stay saved.
- **Settings → Farm tools → Automation** shows each hand's current task, tile and progress. Workers assigned to an area get first pick before helpers. Farmers water dry plants before opening new ground. When you order an early harvest, the farmer can work another tile while it grows. Planting on that same tile waits for the harvest.
- **Blocked routes** stay in the manual queue. Add a people-only gate or clear a path and the worker will retry. The queue also shows the countdown to the next attempt. A blocked delivery keeps its cargo. Automatic routines look for reachable work in the meantime. See the [dispatcher checks](DISPATCH.md) for the test setup and measurements.
- **Settings → Farm tools → Automation** controls the gold reserve, idle farmer help, rancher refills and pausing. Already paid jobs finish their timers. Help and refills start off. Under **Schedule**, set priorities for new tasks and order multiple zones. A worker checks the next area when there is no available work in the first. Click a manual task's priority in the queue to change it. Use **Resize** in a zone to redraw it. Ranchers top up stations in their pastures to three portions when supplies permit.
- **Settings → Farm tools → Shopping cart** combines seeds, materials and decorations. Star favorites, enter quantities across tabs and check out once. **Restock** only spends gold after you save seed targets. Zero disables a target. Seasonal limits and your gold reserve apply. **Sell excess** leaves the specified quantities and protects goods reserved for visitors. Blank skips that product. Check the sale list before confirming.
- **Profit** records gold in and out from the first session with this update, including refunds. It retains the current and prior recorded day. Product estimates use market and stall sales, seed prices per picking or standard recipe ingredients at base prices. Animal goods and fruit show gross sales. These estimates exclude other costs such as labor and buildings.
- Open an animal and choose **Rename** to name it. Pick up an animal and drop it in a fenced home to move it.
- **Shift+1** through **Shift+9** save camera views. Press the number alone to return. Double-click a worker portrait to follow them, then pan or use **Esc** to stop. Hold **Alt** to see through buildings. **H** toggles the interface.

## Exploring the valley

To try the full farm right away, open [the level 9 preview](http://127.0.0.1:5230/?tour). It has a separate save from the regular farm. To leave the preview, open [the regular farm](http://127.0.0.1:5230/).

Click the clock at the top to see today's season, festival and merchant. In **Settings**, turn on **Clear view** to keep daylight brightness and hide fog, rain, snow and storm flashes. This preference is saved per farm. Weather still waters your crops and animals keep their daily routines. Days take 30 minutes, seasons last three days and weather changes during each day. Enable sound here for music, morning calls and action effects. In the preview you can also jump to rain, night or the next season. These controls change the calendar and prices. Construction and production use active play time.

| Barn | New options                                                                                                              |
| ---- | ------------------------------------------------------------------------------------------------------------------------ |
| 1    | Potato, onion, beginner fields, wells, grain mill, livestock, feed stations, troughs, paths, fences, furniture and lamps |
| 2    | Apple and lemon trees, cucumber, lettuce, corn, seasonal seeds, water tanks, channels, sprinklers and fountains          |
| 3    | Peach trees, garlic, bell pepper, bakery, dairy and feed mill                                                            |
| 4    | Cherry trees, rice, chili, farmhands, zones, cottages, Seed Depot and fruit preserves                                    |
| 5    | Pear trees, blueberry, lavender, managed orchards and fishing                                                            |
| 6    | Orange trees, cotton, sugarcane, loom, sawmill and workshop                                                              |
| 7    | Roadside stall                                                                                                           |
| 8    | Greenhouse and rare livestock                                                                                            |
| 9    | Entire 100 × 100 valley                                                                                                  |

- **Build → Land care → Mark land** protects a rectangle against wild tree and stone regrowth. Clear existing obstacles once. Use **Restore** to allow regrowth again.
- **Plant → Fruit trees** lets you choose a sapling once and click each open spot to plant another. Only successful placements cost gold. Press Escape to finish, or planting stops when you cannot afford another. Watch the tree blossom and ripen, then click it to pick or move it. A move keeps the original timer. Click a decorative apple tree to convert it into a new sapling for 67 gold. Selling in the season shown on a seed or tree card pays an extra 15%.
- **Preserves**, **Feed mill** and **Loom** have extra recipes. Switch recipes when the queue is empty. Automatic production follows the selected recipe.
- **Workers** unlocks at barn level 4. See [Farmhands and routines](#farmhands-and-routines) for manual orders, zones and cottages.
- **Build → My buildings** and **Animals → Buildings** open the building list. Use **Upgrades** beside a cottage, coop or pen, or **Manage** for other sites. Alt-click a structure to select it through animals.
- **Building sizes** appear in Build and My buildings. Small fixtures use 1×1, cottages and coops use 2×1, most workshops and livestock pens use 2×2, and warehouses and greenhouses use 3×2. Press **R** before placement to turn a rectangular lot.
- **Production, storage, animal homes and greenhouses** can reach level 30. Each upgrade improves performance. At levels 10, 20 and 30 the same building gets a new design and grows by one row or column. Click **Preview** to choose a side. Green tiles show the addition. A red × indicates a blocked tile. Leave enough walking space inside pastures. Older saves retain their lots until the next milestone. Click any part to manage the building and move or dismantle it as one unit. Open `?buildings` for a separate preview farm with level 9, 10, 20 and 30 bakeries from left to right.
- Click **Dismantle** beside **Build** and drag a box. Choose **Fences only** (including gates), **Roads only** (stone roads, dirt paths and gravel paths), or **Everything** (all eligible structures). You can change the filter in the preview before confirming the red tiles and refund. The game remembers your choice for the session. **Build → Dismantle area** opens the same tool. Yellow structures are protected. Partially selected buildings, occupied homes, busy buildings, decorations, trees and crops stay. Removing fences can release animals.
- **Build** includes Farm, Fields, Production, Utilities, Village, Garden and My buildings tabs. Buildings take 12 or 24 seconds. Paths, channels and fences are immediate. Click a finished building to move it or manage upgrades. **Build → Edit layout** also moves decorations. Repaint structures and switch between wood, white or stone fencing.
- **Production** uses stored ingredients when you queue a batch. Refund the last queued batch to get the ingredients back. Each building can hold two batches at first. Upgrades increase speed and capacity. Use the grain mill's **Queue** for stored flour, or its separate **Mill 3 wheat** action for direct sale. Combine flour and eggs for bread, milk for cheese, wheat and corn for feed, strawberries for jam, wool for fabric, timber for planks, and planks and stone for building supplies. One supply can replace the gold cost of an upgrade.
- **Build → Fields** shows water coverage during placement. Connect the sprinkler to a pipe. A greenhouse with electricity and water doubles harvests within range. Stock feed stations with wheat or mixed feed. Provide a trough for animals to drink from.
- There are 16 kinds of fruit trees, from apples at barn level 2 to pomegranates at level 9. They take 10–17 minutes to bear their first crop and 5–12 minutes between harvests. The juice press, bakery, preserves kitchen, smokehouse, candle maker and restaurant turn the new plants into olive oil, smoothies, tarts, pickles, dried fruit, roasted coffee, scented candles, salads and soups. Trees grow without water. Water each cycle to earn 50% more fruit over time. For a tree producing a single fruit, every second watered harvest yields two.
- **Explore** locates buildings, treasure, restoration sites and fishing piers. At level 5 click water or a pier with no tool selected. A catch arrives eight seconds later. Claim land around abandoned sites to restore them.
- **Trade** shows current crop prices and a daily inn order. Selling ten units of an item reduces its price until the next day, up to a 30 percentage point reduction. Stock a stall for a customer sale every 15 seconds. Crops, clearing, construction, production, fishing and stocked sales advance only while playing.

## Works, materials and automation

Costs grow with the farm. Each barn level asks for better materials, and so do building levels 10, 20 and 30.

| Barn | Materials                        | Made in                                     |
| ---- | -------------------------------- | ------------------------------------------- |
| 1–2  | Logs and stone                   | Gathered by hand                            |
| 3–4  | Planks, stone blocks             | Sawmill, stonecutter                        |
| 5–6  | Beams, masonry, iron bars, glass | Carpenter, stonecutter, smelter, glassworks |
| 7–9  | Frames, machine parts            | Carpenter, machine shop                     |

Farms saved before this update keep their level, buildings and stock. The merchant sells a few refined parts each visit at a high price.

Open **Settings → Farm tools → Works**:

- **Orders** makes a product and every part it needs. Workshops must be connected to power or water where they ask for it. **Make what’s missing** on the barn page orders the parts for the next upgrade.
- **Holdups** names the first missing step behind each waiting workshop, with a button that fixes it.
- **Plans** lists sites marked with **Build → Plan**. A builder starts each one when its parts are in the barn. Automatic upgrades spend gold only above the amount you choose to keep.
- **Contracts** are large orders with a deadline. A train station adds bigger ones.

New jobs: the **builder** (barn 4) carries materials and speeds up construction, the **crafter** (barn 5) helps at busy workshops and the **mechanic** (barn 7) tunes machines. Machines slow down with use but never stop.

**Conveyors** move goods between two buildings, or a building and the barn, when deliveries are turned on there. A **tractor shed** harvests, replants and waters nearby fields using power or biofuel. The **research lab** unlocks four more improvements.

Open `?works` for a separate preview farm with every works building.

## Village life

- The first visitor arrives about 35 seconds after starting the new village clock. Look for a speech bubble or use **Visitors**. No stall or supplies are required. Choose **Accept & track** or deliver immediately. Bea also offers a free introduction.
- Guests visit every 4–6 active minutes. They spend three minutes at the farm. **Orders → Favors** lets you complete up to three tracked requests, call a guest back for pickup, or release goods reserved for that favor. Accepted requests last 30 active minutes. Automatic recipes and stall sales leave protected amounts in the barn.
- In **Build → Garden**, try a flower arch, picnic table, garden statue, box hedge or farm sign. Click an ornament, bench, lamp, flower garden or fountain to move it or store it. Use **Place** to bring it back. The original tile must be free to undo storage. Press Escape to cancel a move.
- Idle staff take walks and visit nearby places after 15–30 seconds. Orders take precedence. A worker in mid-stride finishes the current step before turning.

## Festivals and collection

Each three-day season ends with a festival: Blossom Fair, Summer Farm Show, Harvest Market and Lantern Night. Click the clock and choose the festival to see the entries, the goods each one needs and its prize.

- The festival is announced on the first day. Entries open on the second day, and prizes are handed out on the third.
- Enter one display each season. The first entry in every festival suits a level 1 farm. The largest prizes need bakery, dairy, loom or preserve goods.
- An earned prize waits until you collect it, even in a later season. Festivals repeat every year, so nothing is missed for good.
- **Today → Collection** is the farm album for animals, coats, crops, artisan goods, farmhands, barn stages and festivals. It records what your farm has now and what it gains later. Each full page pays one gold reward.

New farms start with fewer buttons. **Utilities**, **Manage**, **Visitors** and **Dismantle** appear at barn level 2 and **Workers** at level 4, or sooner if the farm already needs them. New buttons glow for a few seconds.

Farmhand names and walking routes appear when you point at a worker, follow one, or open the worker layer. Blocked workers always show theirs. Power and water badges are small until you point at the building.

## Farmhands and routines

- A vacant cottage shows only workers who need a bed. Choose **Hire** to recruit directly into the cottage or **Building & upgrades** to improve it. Open a field or vegetable garden to select a crop, see seed counts and choose a seed quantity and buy without leaving the field.

- **Workers** has two tabs: **My workers** and **Hire**. Nobody has a fixed job. Open someone, choose a task such as farming, cutting trees, mining or animals, then draw a box on the map. They start on their own and take that trade. Open a busy worker to change the task or stop it. The list shows who has no task.
- **One-time orders** are under a worker's **More options**. Select an action and click or drag across the land. Orders take priority over the task. Press Escape to stop adding them.
- **One-time area orders** work for all four professions. Use Mine for rocks, Chop for trees, or select a farming task. A rancher can use **Feed in area** or **Collect in area** to select the animals currently eligible inside the box. Existing individual animal buttons still work. Orders use available resources when the worker reaches each site. Unreachable or unaffordable jobs are skipped. Dragging over the same area again skips duplicate targets. You can queue Plow, Plant, Water and Harvest over the same field in sequence.
- **Settings → Farm tools → Zones** lets you draw a rectangle by dragging from corner to corner inside your land. Pick the crop or stock goal and assign a specialist. Use **Farm tools → Automation → Schedule** to add more areas in priority order. Pause or resume from the zone or worker panel. Zone outlines appear while managing or drawing zones. Closing the panel hides the outlines and leaves assigned workers active. Teal outlines mark ranchers’ work areas.
- **Farmers** plow for 1 gold per tile, use stored seeds, water dry soil, collect ripe crops, bring them to the barn and replant. From Barn 5, give a worker the **orchard** task and draw over your trees. They water trees and collect every kind of fruit and apples from the original orchard building, deliver to the barn, then wait for another crop. Lumberjacks and miners spend gold to replenish timber and stone up to a stock goal. Ranchers collect animal products and use wheat for feeding inside their pasture. Construction runs automatically from **Build**. Former builders become farmers on load. Construction and upgrades already paid for continue, and unstarted builder orders, building plans and building zones are retired.
- **Workers → Build cottage** costs 5 timber and 3 stone. Every new hire has 60 active minutes to secure a home. A new cottage goes to the first worker without a bed. Workers who leave return their cargo and keep their experience and equipment for rehiring with a vacant cottage. Previously unhoused workers on existing saves have staggered deadlines that start only when you acknowledge the housing notice. Housed workers enter their cottage at night between routine jobs. Look for the sleep indicator on the roof. Successful jobs earn XP. Every ten XP raises a worker's level, up to level 5. Buy better tools and farmer packs from the worker panel.
- **Automatic production** is one switch. Open a workshop and turn on **Make automatically**. It keeps working while the barn has ingredients. **Upgrade automatically** raises the building whenever you can afford it and leaves the gold you choose. A roadside stall also lets you choose what to sell and how many to keep.
- **Barn → Auto sell** sells goods every night at 23:00, then saves the farm. Add a rule for a group or one item, and sell all of it or only what is above a number. Goods promised to visitors are never sold.
- The **Decoration shed** keeps stored decorations. Open it to place them again.

### Graphics and performance

Open **Settings → Picture**. **Auto** is the default. Auto targets up to 120 FPS on high-refresh displays, subject to the browser and hardware. Choose **Limit to 60 FPS** to save power or **Allow 120 FPS** to lift that cap. Auto starts large farms at reduced detail with a 60 FPS cap and restores full detail after sustained smooth play. Choose **Use Lightweight** to keep the lighter setting for this farm. It limits rendering to about 30 frames per second, reduces weather particles, and uses smaller cached images. Under sustained heavy load the playfield can drop in resolution. The interface and farm rules stay the same.

After one minute without input, or while another window has focus, the visible farm draws at up to 15 FPS. Moving the mouse over it, pressing a key or switching back wakes it up. Workers and timers continue while the game is open. Hidden tabs skip drawing entirely.

Settings shows recent frames per second, longest frame time, approximate graphics cache size and JavaScript heap usage when Opera exposes it. These memory readings cover part of the game, not all browser or GPU memory. The measurements stay local.

At wider zoom levels, large fields and worker markers are drawn in reusable sections. Rain and snow use a fixed number of particles per screen, independent of the number of tiles. Zoom in for animated growth and ready-to-harvest effects. If a previous launch was interrupted, **Startup protection** keeps graphics light for that session. [Safe mode](http://127.0.0.1:5230/?safe) forces the same protection without changing your saved preference.

### Saving and reopening a farm

The farm keeps running while you switch tabs, minimize Opera GX or use another screen. Hidden tabs skip drawing and sound updates while workers, animals, production, crops, construction, visitors and the farm clock keep going. Closing the game freezes the farm at the saved time. If the browser suspends the tab or the PC sleeps, timers advance on return, but the game skips long backlogs of movement to prevent a freeze. A discarded tab resumes from its last checkpoint. There is no offline simulation. Only one tab can play the same farm at a time.

- Use **Save** above the zoom controls or **Ctrl+S** to save immediately. Hover over Save to see the time of the last successful save in this session.
- While playing, New Rise batches changes every 15 seconds. It writes only changed records to SQLite. Hiding the tab triggers a checkpoint and background saves continue. Closing the tab triggers a final save attempt. A pending batch can be retried on reopening. Sudden power loss may lose changes since the last successful save. If the HUD says saving is unavailable, restart the local server and click **Save** while the game is still open.
- On Windows, the server stores the database in `%LOCALAPPDATA%\New Rise\farms.sqlite`. Use the same Opera GX profile and address. Browser site data holds the farm ID, so clearing it can disconnect you from that database. The first launch imports the previous browser save without deleting it. It uses the last recorded worker timestamp, or the time of import if that timestamp is missing.
- If a saved state fails validation, the game tries the previous save, then a checkpoint updated about every five minutes. These share the same database. To protect against disk loss, close the game and stop the server before copying the whole data folder and backing up your browser profile.
- [Open with lighter graphics](http://127.0.0.1:5230/?safe) if startup was interrupted.

## Seed buy orders

- Open **Settings → Farm tools → Shopping cart → Restock**. Enter the number of each seed you want to keep on hand. Review the next refill cost and click **Save targets**. Zero turns off a manual target. These orders work without a building.
- At Barn Lv. 4, open **Build → Fields** and place a **Seed Depot** for 6 timber and 4 stone. After construction, open it and choose **Seed orders → Field stock**. Choose one planting, or upgrade the depot to unlock two and then three. The highest completed depot level applies across the farm.
- Each field or vegetable garden counts its full rectangle, including blocked tiles. Two 4×4 zones of carrots need 32 seeds per planting. The larger of the combined field target and manual target applies, up to 9,999 per crop. Changing the crop or resizing the zone changes future orders. Removing the last depot pauses field orders.
- Orders refill only what is missing, using standard prices and available gold above the shared worker reserve. Limited funds may buy part of an order. Seasonal seeds wait for their season. Merchant-only seeds are excluded. Refills run while the farm is active, including in the background, and freeze when closed.

## Traveling merchants

Milo visits new farms on Day 1. After that, a cart arrives every 2–4 farm days at a randomly chosen hour from 08:00 through 15:00. Both merchants appear in each pair of return trips in random order. The portrait shows the next visit. Click it between visits to preview the offers. Reloading preserves the schedule and sold items.

- The cart approaches for 12 seconds and stays for three minutes. A connected road from the farm boundary toward the barn guides the cart and visiting guests. Use **Watch arrival** to replay the approach without refilling the cart or extending the visit.
- The first shop offers three exclusive sunflower seeds for 48 gold and a star lantern for 65 gold. Future stock rotates through seed packs, timber, stone, building supplies, animal feed and lanterns. Ivy also brings a supply chest with a rotating bonus.
- Both merchants buy crops and pay a premium for requested animal goods. Each offer can be taken once per visit.

## Farm animals

- Buy repeatedly in **Market → Animals**. The same tab stays open and the balance and quantities update after each purchase. A full herd or insufficient gold disables the relevant purchases. Merchant stock still has a per-visit limit.

New and existing farms get two hens, one cow and two sheep. They walk around the barn, forage or rest on their own. **Animals** shows what each animal is doing. **Find** centers the camera on one, and **Ring bell** calls free animals toward the barn and housed animals toward their shelter. Leave grass or paths between fenced areas so they can get through.

Click the product bubble to collect it, or use **Animals**. Click the animal itself to see its care and pickup options. Each animal holds one product until you collect it, even while the game is closed. One harvested wheat halves the remaining wait once per cycle. Sell goods at the market or buy more animals in **Animals → Add animals** where the herd counter shows your current limit. You start with 12 spaces. Each completed chicken coop or livestock pen adds 4 at level 1 and another 2 per upgrade. All buildings count together. A gate can stay open without losing spaces. Dismantling never removes animals, but you must have free capacity to buy more. Enlarge the fenced yard if there is too little room for everyone to walk.

| Animal  | Cost | Product | Time after collection | Sale price |
| ------- | ---: | ------- | --------------------: | ---------: |
| Chicken |   80 | Egg     |                  60 s |         12 |
| Cow     |  190 | Milk    |                 100 s |         32 |
| Sheep   |  160 | Wool    |                 120 s |         40 |

Prices in this table are base prices. The first products arrive sooner. The farm saves animals, feed progress and goods. Reloading restores the saved herd and its movement. Milo stays visible while tools are in use.

## Coops, pens and fencing

- Choose **Build → Chicken coop** for hens or **Livestock pen** for cows and sheep. Choose **5×5 yard** and click the center of the site to place a shelter, 16 panels and a closed gate. The first home of each type and the first 32 panels are free. Additional panels cost 1 timber each, coops 3 and livestock shelters 4. Dismantling returns starter pieces to the kit or refunds spent timber.
- For a custom shape, choose **Home only**, then **Build → Rail fence**. Drag along a row for a wall or between opposite corners to outline a rectangle. Shared panels are reused. Click a rail and choose **Add people-only gate**. Workers can walk through while animals stay inside. Use **Let animals through** for free grazing. A home can be placed before or after the fence.
- Homes take in unassigned animals of the right kind when construction finishes. Click the building for **Move in**, **Release**, gate controls and **Collect all**. New arrivals join an enclosed home with room, or you can assign them with **Move in**. Keep enough grass or paths free for every animal and leave space on both sides of gates.
- Click an animal, choose **Pick up**, and click clear grass in a fenced area. A compatible enclosed shelter becomes its home. A simple fenced paddock also works. Escape cancels the move.
- A complete fence keeps the animals inside. Open a gate for free grazing. Closing the last gap calls assigned animals back through the gate. Opening a shared gate joins adjacent yards. The game saves assignments, fences and gate positions.

## Development

The projection, camera, terrain, fence and drawing primitives are adapted from the local Rise of King project. The game draws its graphics directly on Canvas. No image assets are loaded at runtime.

Run `npm ci` to restore test tools if needed. Use `npm test` for the rules and camera checks. With the server running, `npm run test:browser` launches an isolated Opera GX session on Windows and updates gameplay screenshots under tests/.

With the local server running, use these checks in isolated Opera GX profiles on Windows.

- `npm run test:utilities` checks utility controls, background routing and a fully wired 100×100 map.
- `npm run test:rendering` exercises camera and crop updates and compares incremental redraws against a clean render.
- `npm run test:frames` measures frames painted by the foreground game at 1280×800 with the 60 FPS limit, 10 working farmhands, 66 animals and thousands of crops. It reports opening, barn, panning, zoom and overview separately. Compare the intervals between rendered frames (`gap`) with the 16.7 ms target. The simulation and drawing times measure work inside each frame. Neither measure guarantees a physical display rate.
- `npm run test:estate` exercises 50 farmers and 200 chickens. It extends the test roster in memory only. Add `-- --frames` for a wide-view animation sample or `-- --fast` to advance two simulated hours.
- `npm run test:soak` runs for two real hours. It steps workers and animals four times per second, draws twice per second and rotates through three zoom levels. The reported times measure simulation and drawing work, not monitor frame rate.
