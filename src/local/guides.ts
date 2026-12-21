import type { Activity } from '../../shared/contract'

export type Point = [latitude: number, longitude: number]

export type Stop = [
  location: string, point: Point, name: string, category: Activity['category'],
  window: Activity['window'], minutes: number, cost: [number, number],
  indoor: boolean, description: string, alternative?: string,
]

export interface Guide {
  country: string
  center: Point
  aliases: string[]
  title: string
  summary: string
  areas: { locality: string, theme: string, stops: Stop[] }[]
}

// The first three stops of each of the first three areas are a fixed sample route.
// Q numbers link to Wikidata coordinates. Additional sources and assumptions in docs/DESTINATIONS.md.
// prettier-ignore
export const guides: Record<string, Guide> = {
  Gokarna: {
    country: 'India', center: [14.55,74.3167], aliases: [],
    title: 'Gokarna by the sea',
    summary: 'Walk the temple lanes, make time for the coast and take a day trip south to the red walls of Mirjan. Arrange transport to Kumta in advance.',
    areas: [
      { locality: 'Gokarna town', theme: 'A temple town by the sea', stops: [
        ["Mahabaleshwar Temple", [14.5436,74.3166], "Explore the temple streets", "Culture", "morning", 60, [0,0], false, "Follow the lanes around the Shiva shrine. Check local entry and dress rules before approaching the gate."], // Q1846503
        ["Koti Teertha", [14.5415,74.3202], "Sketch the temple tank", "Art", "afternoon", 45, [0,0], false, "Trace the rooflines reflected in the tank from the street, giving worshippers space."],
        ["Gokarna Main Beach", [14.5425,74.3137], "Watch the light over the Arabian Sea", "Relaxation", "evening", 60, [0,0], false, "Walk the shore beside town and sit back from the water for sunset."],
        ["Gokarna town centre", [14.55,74.3167], "Shop for local spices", "Shopping", "morning", 45, [0,0], false, "Compare small packs of pepper and cardamom in the town shops. Purchases are extra."], // Q1025271
      ] },
      { locality: 'South Gokarna', theme: 'Two coves and a long lunch', stops: [
        ["Om Beach", [14.5194,74.3195], "Walk the twin curves of Om Beach", "Nature", "morning", 90, [0,0], false, "Look for the two arcs of sand that give the beach its name. Take the road to Kudle for lunch."],
        ["Kudle Beach cafés", [14.5285,74.3159], "Lunch by the palms", "Food", "afternoon", 75, [200,600], true, "Ask a beach café about its thali or coconut curry and settle in for a slow meal.", "Bring a picnic if seasonal cafés are closed."],
        ["Kudle Beach", [14.5253,74.3148], "Unwind at Kudle", "Relaxation", "evening", 70, [0,0], false, "Leave time to stroll the crescent of sand and watch the changing colours before dusk."],
      ] },
      { locality: 'Kumta and Mirjan', theme: 'Laterite walls and the Kumta coast', stops: [
        ["Mirjan Fort", [14.4888,74.4175], "Explore the ramparts of Mirjan", "Culture", "morning", 90, [0,200], false, "Look for the fort’s laterite arches and water channels. Confirm access before setting off from Gokarna."], // Q6873592
        ["Kumta", [14.42,74.4], "Find a coastal lunch in Kumta", "Food", "afternoon", 65, [150,450], true, "Try a local rice plate with a coconut-based curry. Ask about the day’s vegetarian dishes."], // Q2238911
        ["Baada Beach", [14.4657,74.3738], "A stretch of the Kumta coast", "Nature", "evening", 45, [0,0], false, "Pause on the sand before heading back. Arrange a return ride before arriving."],
      ] },
      { locality: 'Western Ghats', theme: 'A day trip inland', stops: [
        ["Yana Caves", [14.5897,74.5662], "Walk to the rock formations at Yana", "Adventure", "morning", 165, [0,300], false, "Allow extra time for the drive inland. Check trail conditions and follow the marked approach to the dark limestone towers."], // Q7315455
      ] },
      { locality: 'South Gokarna', theme: 'A remote beach excursion', stops: [
        ["Paradise Beach", [14.5183,74.3371], "Plan an outing to Paradise Beach", "Adventure", "morning", 180, [500,1800], false, "Arrange a local guide or licensed boat and confirm the return trip, conditions and seasonal access first.", "Stay on the main beach if the sea or trails are rough."],
      ] },
    ],
  },
  Goa: {
    country: 'India', center: [15.495,73.831], aliases: [],
    title: 'Goa beyond the shore',
    summary: 'Spend one day in Panaji, another among the churches of Old Goa and a third following the coast north from Aguada.',
    areas: [
      { locality: 'Panaji', theme: 'Painted houses and the Mandovi', stops: [
        ["Fontainhas", [15.495,73.831], "Walk the lanes of Fontainhas", "Art", "morning", 80, [0,0], false, "Look for painted walls and tiled street signs from public lanes. Ask before photographing private homes."], // Q5465121
        ["Panaji", [15.48,73.83], "Taste a Goan thali", "Food", "afternoon", 75, [250,700], true, "Look for a family restaurant serving rice, kokum and a choice of local curries."], // Q214681
        ["Miramar Beach", [15.4831,73.8072], "Stroll along Miramar", "Relaxation", "evening", 60, [0,0], false, "Take a short ride west to the wide sand near the mouth of the Mandovi."], // Q6872686
        ["Mandovi riverfront", [15.5034,73.8412], "An evening by the river", "Nightlife", "evening", 75, [0,0], false, "Follow the Panaji promenade and watch the lights of the boats pass."], // Q2587169
      ] },
      { locality: 'Old Goa', theme: 'Churches of the old capital', stops: [
        ["Basilica of Bom Jesus", [15.5009,73.9116], "Visit the basilica", "Culture", "morning", 65, [0,0], true, "Compare the exposed stone exterior with the gilded altar inside. Plan around services."], // Q391123
        ["Sé Cathedral", [15.5038,73.9123], "Look inside Sé Cathedral", "Art", "afternoon", 50, [0,0], true, "Notice the scale of the nave and the carved details of the chapels. Respect worship times."], // Q2942482
        ["St Cajetan’s Church", [15.5057,73.9153], "Follow the path to St Cajetan’s", "Culture", "afternoon", 50, [0,0], false, "Walk northeast from the cathedral for a look at the dome and pale façade."],
      ] },
      { locality: 'Bardez', theme: 'From the fort to the sand', stops: [
        ["Fort Aguada", [15.4923,73.7736], "Walk the walls at Aguada", "Culture", "morning", 90, [0,300], false, "Look out towards the river mouth from the upper fort and find the old lighthouse."], // Q4991900
        ["Sinquerim", [15.5027,73.7669], "Lunch in Sinquerim", "Food", "afternoon", 75, [300,850], true, "Stop near the beach for a Goan curry or a plate of bhaji with local bread."], // Q7525001
        ["Candolim", [15.52,73.75], "Wind down in Candolim", "Relaxation", "evening", 75, [0,0], false, "Walk towards the beach along a public access lane for the last light of the day."], // Q858424
        ["Calangute", [15.545,73.7631], "Explore the market lanes", "Shopping", "afternoon", 60, [0,0], false, "Browse colourful beachwear and textiles. Compare prices before buying."], // Q861976
        ["Baga", [15.5589,73.7533], "Catch the evening bustle in Baga", "Nightlife", "evening", 90, [0,0], false, "Walk the lively beach roads and look for music. Allow extra for venues and refreshments."], // Q4841379
      ] },
      { locality: 'Chapora', theme: 'A headland above the sea', stops: [
        ["Chapora Fort", [15.6061,73.7364], "Climb to the headland", "Adventure", "morning", 90, [0,0], false, "Take the uphill path to the fort for a view of the Chapora estuary."], // Q5073352
        ["Vagator Beach", [15.598,73.7448], "Explore the coast at Vagator", "Nature", "afternoon", 70, [0,0], false, "Watch the waves reach the red headland and take a break on the sand."], // Q3553247
      ] },
    ],
  },
  Jaipur: {
    country: 'India', center: [26.924,75.8267], aliases: [],
    title: 'Three days in the Pink City',
    summary: 'Trace the patterns of Hawa Mahal, see how artists print cloth by hand and spend an afternoon among the collections of Albert Hall.',
    areas: [
      { locality: 'Pink City', theme: 'Palace windows and giant sundials', stops: [
        ["Hawa Mahal", [26.924,75.8267], "See the Palace of Winds", "Art", "morning", 55, [0,0], false, "Find the tiered rows of miniature windows from the street while the morning light falls on the pink façade."], // Q836531
        ["Jantar Mantar", [26.9247,75.825], "Read a giant sundial", "Culture", "afternoon", 75, [50,500], false, "Look for the tall triangular gnomon and follow its shadow along the scale.", "Head to a covered gallery in City Palace in heavy rain."], // Q508634
        ["City Palace", [26.9255,75.8236], "Explore the palace galleries", "Culture", "afternoon", 110, [300,1800], true, "Look for painted gates and court textiles. Check which rooms your ticket includes."], // Q2723395
        ["Johari Bazaar", [26.9198,75.8259], "Browse the jewellery shops", "Shopping", "evening", 60, [0,0], false, "Look for enamel work and gemstone settings behind the pink shopfronts. Purchases are extra."],
      ] },
      { locality: 'Amer', theme: 'Hilltop walls and printed cloth', stops: [
        ["Amber Fort", [26.9859,75.8507], "Walk through Amber Fort", "Adventure", "morning", 135, [100,900], false, "Take the uphill approach early and look for mirror work in the palace courtyards."], // Q456817
        ["Anokhi Museum of Hand Printing", [26.9939,75.8508], "Discover block printing", "Art", "afternoon", 70, [100,400], true, "Follow the stages from carved wooden block to finished textile inside a restored haveli."], // Q61931254
        ["Jal Mahal", [26.9533,75.8461], "Spot the palace on the lake", "Nature", "evening", 50, [0,0], false, "Stop at the public lakeside promenade on the way back to town for views across Man Sagar."], // Q2757538
        ["Panna Meena ka Kund", [26.9912,75.8512], "Study the stepwell geometry", "Culture", "morning", 35, [0,0], false, "Look down at the interlocking flights of steps from the permitted viewing area."], // Q97119522
      ] },
      { locality: 'Ram Niwas', theme: 'A garden, a museum and street food', stops: [
        ["Ram Niwas Garden", [26.9153,75.8187], "Stroll through Ram Niwas", "Relaxation", "morning", 55, [0,0], false, "Find a quiet path beneath the trees near the museum and pause for a shaded break."], // Q2770471
        ["Albert Hall Museum", [26.9118,75.8195], "Browse the decorative arts", "Art", "afternoon", 105, [50,600], true, "Start with the ceramics and textiles, then look back at the elaborate exterior from the gardens."], // Q4710411
        ["Masala Chowk", [26.9103,75.8206], "Taste Jaipur street food", "Food", "evening", 75, [150,500], false, "Compare stalls and build a tasting plate around pyaaz kachori, chaat or sweets.", "Try a nearby sweet shop if the food court is closed."],
        ["Birla Mandir", [26.8922,75.8155], "See the marble temple", "Culture", "evening", 45, [0,0], false, "Look for carved panels along the white exterior and check visitor rules before going inside."], // Q4916529
      ] },
      { locality: 'Aravalli hills', theme: 'Fortifications above Jaipur', stops: [
        ["Nahargarh Fort", [26.9375,75.8158], "Look out over Jaipur", "Adventure", "morning", 120, [50,500], false, "Allow time for the hill road and explore the viewpoints within public areas of the fort."], // Q2723401
        ["Jaigarh Fort", [26.9828,75.8447], "Trace the hill defences", "Culture", "afternoon", 100, [100,500], false, "Take the road to Jaigarh and follow the walls overlooking the Amer valley."], // Q2722759
      ] },
    ],
  },
  Bengaluru: {
    country: 'India', center: [12.975,77.5933], aliases: ["Bangalore"],
    title: 'Bengaluru under the trees',
    summary: 'Pair garden walks with hands-on science, a south Indian lunch and a tour of the city’s old market district.',
    areas: [
      { locality: 'Central Bengaluru', theme: 'A green heart and a science museum', stops: [
        ["Cubbon Park", [12.975,77.5933], "Follow a tree-lined avenue", "Nature", "morning", 75, [0,0], false, "Look for broad rain trees and take a path past the red library building."], // Q3633776
        ["Visvesvaraya Industrial and Technological Museum", [12.9751,77.5964], "Try the science exhibits", "Culture", "afternoon", 100, [100,400], true, "Allow time to try the working models and find out how the engines move."], // Q3537014
        ["Vidhana Soudha", [12.9797,77.5907], "See the state legislature", "Art", "evening", 40, [0,0], false, "Take in the granite façade and central dome from the public road outside the complex."], // Q283257
        ["Government Museum", [12.9747,77.5958], "Explore local archaeology", "Culture", "afternoon", 75, [20,200], true, "Ask which galleries are open and seek out early sculpture from Karnataka."], // Q372869
      ] },
      { locality: 'South Bengaluru', theme: 'Garden paths and a hot dosa', stops: [
        ["Lalbagh Botanical Garden", [12.95,77.59], "Walk to the glasshouse", "Nature", "morning", 105, [20,150], false, "Look for the glasshouse, old trees and the rocky outcrop on a garden loop."], // Q200711
        ["Mavalli Tiffin Rooms", [12.9552,77.5855], "Lunch in Mavalli", "Food", "afternoon", 75, [150,450], true, "Check the queue and try a local meal or a dosa if tiffin service is available.", "Try a neighbourhood darshini for a quicker meal."], // Q6794121
        ["Gandhi Bazaar", [12.946,77.5685], "Browse flowers and fresh produce", "Shopping", "evening", 60, [0,0], false, "Explore the market streets of Basavanagudi and compare the flower garlands."], // Q39086796
      ] },
      { locality: 'Old Bengaluru', theme: 'The old fort district', stops: [
        ["KR Market", [12.9636,77.5775], "See the morning market", "Shopping", "morning", 65, [0,0], false, "Take in the wholesale flower trade from the edge of the busy market lanes."], // Q18386400
        ["Bangalore Fort", [12.9629,77.576], "Find the Delhi Gate", "Culture", "afternoon", 50, [0,0], false, "Look for the surviving gateway and trace the line of stonework against the modern streets."], // Q4855049
        ["Tipu Sultan’s Summer Palace", [12.9595,77.5736], "Explore the teak palace", "Art", "afternoon", 65, [25,400], true, "Follow the rows of wooden columns and look for surviving painted details."], // Q7809034
      ] },
      { locality: 'Central east', theme: 'Lake paths and late cafés', stops: [
        ["Ulsoor Lake", [12.9815,77.6192], "Take a lakeside break", "Relaxation", "morning", 60, [0,0], false, "Find an open stretch of public lake path and watch for waterbirds."], // Q30587793
        ["Commercial Street", [12.9822,77.6084], "Hunt for textiles", "Shopping", "afternoon", 75, [0,0], false, "Explore the side lanes for fabrics and accessories. Leave purchases outside the sightseeing budget."], // Q24943501
        ["Church Street", [12.975,77.6048], "Bookshops and an evening café", "Nightlife", "evening", 90, [150,500], true, "Browse a bookshop and pick a nearby café for coffee and conversation."], // Q48733607
      ] },
      { locality: 'Palace district', theme: 'Paintings and palace interiors', stops: [
        ["National Gallery of Modern Art Bengaluru", [12.9897,77.5881], "Visit the modern art collection", "Art", "morning", 105, [20,600], true, "Start with the Indian paintings and leave time for temporary exhibitions."], // Q17077814
        ["Bengaluru Palace", [12.9985,77.5921], "Look inside Bengaluru Palace", "Culture", "afternoon", 90, [250,900], true, "Check for event closures and compare the Tudor-style exterior with the furnished interiors."], // Q3520057
      ] },
    ],
  },
  Udaipur: {
    country: 'India', center: [24.576,73.683], aliases: [],
    title: 'Udaipur by the water',
    summary: 'See the city from its palace terraces, unwind among fountains and follow the western shore for an evening view across Lake Pichola.',
    areas: [
      { locality: 'Old city', theme: 'The palace and the ghats', stops: [
        ["City Palace", [24.576,73.683], "Wander the palace museum", "Culture", "morning", 140, [300,1000], true, "Follow the courtyards and painted rooms, pausing at windows overlooking Lake Pichola."], // Q2723521
        ["Jagdish Temple", [24.5797,73.6836], "Study the carved temple façade", "Art", "afternoon", 45, [0,0], false, "Look at the rows of carved figures from the public approach. Check worship hours for entry."], // Q6122350
        ["Gangaur Ghat", [24.5799,73.6817], "Sit by Pichola", "Relaxation", "evening", 55, [0,0], false, "Watch the waterfront change colour from the steps, keeping the path to the water clear."], // Q28154058
        ["Bagore Ki Haveli", [24.5797,73.68], "See a haveli collection", "Art", "afternoon", 75, [100,450], true, "Explore the rooms of a historic lakeside residence and look for the displays of costume and craft."], // Q4842076
      ] },
      { locality: 'Fateh Sagar', theme: 'Fountains, hills and lake views', stops: [
        ["Saheliyon Ki Bari", [24.6028,73.6853], "Walk among the fountains", "Nature", "morning", 70, [30,250], false, "Follow the water channels through shaded garden paths and find the lotus pools."], // Q7399592
        ["Moti Magri", [24.5983,73.6831], "Visit the hilltop memorial", "Culture", "afternoon", 75, [50,300], false, "Follow the approach to the equestrian memorial and take in views towards Fateh Sagar."], // Q6917655
        ["Fateh Sagar Lake", [24.6,73.67], "Try lakeside snacks", "Food", "evening", 65, [100,350], false, "Look for a corn or chaat stall along the promenade and pause at the water’s edge."], // Q5437400
        ["Bharatiya Lok Kala Mandal", [24.5945,73.6895], "Discover Rajasthani folk arts", "Art", "afternoon", 80, [80,400], true, "Look for puppets and masks in the collection. Check separately for performance tickets."], // Q4901233
      ] },
      { locality: 'West Udaipur', theme: 'The Aravallis above Pichola', stops: [
        ["Monsoon Palace", [24.594,73.639], "Climb by road to Sajjangarh", "Adventure", "morning", 110, [150,1000], false, "Arrange the uphill transfer and take in the lake basin from the palace terraces."], // Q3321537
        ["Sajjangarh Biological Park", [24.5932,73.6497], "Explore the foothills", "Nature", "afternoon", 100, [50,500], false, "Check access at the foot of the hill and follow the visitor trail through the park.", "Visit a craft gallery in town during intense heat."], // Q22080053
        ["Ambrai Ghat", [24.5775,73.6779], "Look back at City Palace", "Relaxation", "evening", 60, [0,150], false, "Return to the west bank for a view of the illuminated palace across the lake."], // Q29467437
      ] },
      { locality: 'Gulab Bagh', theme: 'Gardens and classic cars', stops: [
        ["Gulab Bagh", [24.5714,73.6928], "Explore the garden paths", "Nature", "morning", 60, [0,100], false, "Look for a shaded bench among old trees in the garden south of the city centre."], // Q5617187
        ["Vintage and Classic Car Museum", [24.5757,73.6945], "Inspect the royal car collection", "Culture", "afternoon", 70, [300,850], true, "Compare the bodywork and interiors of cars once used by the royal family."], // Q24952067
        ["Doodh Talai Lake", [24.5684,73.6848], "Walk around Doodh Talai", "Relaxation", "evening", 50, [0,0], false, "Look back towards the old city from a public lakeside path."], // Q23808172
      ] },
      { locality: 'Ahar', theme: 'Memorials east of the city', stops: [
        ["Ahar Cenotaphs", [24.5878,73.7194], "Explore the domed memorials", "Culture", "morning", 65, [0,200], false, "Compare the carved columns and rooflines from the permitted areas of the memorial grounds."], // Q4694973
      ] },
    ],
  },
  Mumbai: {
    country: 'India', center: [18.9325,72.8317], aliases: ["Bombay"],
    title: 'Mumbai from harbour to headland',
    summary: 'Start at the harbour, follow the curve of Back Bay and spend a day on the Bandra coast.',
    areas: [
      { locality: 'Colaba and Kala Ghoda', theme: 'The harbour and its galleries', stops: [
        ["Gateway of India", [18.9218,72.8347], "Take in the harbour arch", "Culture", "morning", 60, [0,0], false, "Find a spot on the plaza to see the arch against the boats in the harbour."], // Q864862
        ["Chhatrapati Shivaji Maharaj Vastu Sangrahalaya", [18.9267,72.8322], "Explore the museum galleries", "Art", "afternoon", 120, [150,1000], true, "Choose a wing for sculpture or miniature paintings and take a look up at the main dome."], // Q1071500
        ["Colaba Causeway", [18.9235,72.8318], "Shop the Causeway", "Shopping", "evening", 70, [0,0], false, "Browse the pavement stalls for jewellery and printed textiles. Purchases are extra."], // Q5141858
        ["Jehangir Art Gallery", [18.9275,72.8317], "See a changing exhibition", "Art", "afternoon", 55, [0,0], true, "Check the day’s exhibition boards and choose a room of contemporary Indian art."], // Q6176452
      ] },
      { locality: 'Back Bay', theme: 'Garden views and beach snacks', stops: [
        ["Hanging Gardens", [18.9567,72.8049], "Explore Malabar Hill", "Nature", "morning", 65, [0,0], false, "Check which paths are open before setting out among hedges above the bay."], // Q5647995
        ["Kamala Nehru Park", [18.9551,72.805], "Pause above the bay", "Relaxation", "afternoon", 45, [0,0], false, "Look for the boot-shaped playhouse and seek out a shaded viewpoint."], // Q6355601
        ["Girgaon Chowpatty", [18.951,72.811], "Taste bhel by the sea", "Food", "evening", 65, [100,400], false, "Pick a busy stall for bhel puri or pav bhaji and watch the evening crowd arrive."], // Q5564239
        ["Marine Drive", [18.944,72.823], "Walk the Queen’s Necklace", "Nightlife", "evening", 60, [0,0], false, "Stroll a section of the promenade as the lamps light up around Back Bay."], // Q985828
      ] },
      { locality: 'Bandra', theme: 'A fort by the Arabian Sea', stops: [
        ["Bandra Fort", [19.0418,72.8186], "Walk to Land’s End", "Culture", "morning", 55, [0,0], false, "Check access to the old fort and look for the Sea Link from public viewpoints."], // Q5049681
        ["Mount Mary Basilica", [19.0467,72.8225], "See the hilltop church", "Art", "afternoon", 45, [0,0], true, "Walk up to the twin spires and pause quietly inside if services allow."], // Q3635765
        ["Bandstand Promenade", [19.0427,72.8191], "Watch the tide from Bandstand", "Relaxation", "evening", 65, [0,0], false, "Follow the public promenade along the rocky shore and stay back from the waves."], // Q4854721
        ["Carter Road Promenade", [19.0652,72.8232], "Find a snack on Carter Road", "Food", "evening", 60, [150,550], false, "Choose a small bite from a nearby eatery and take a walk along the sea."], // Q5047210
      ] },
      { locality: 'Fort district', theme: 'Market halls and Gothic façades', stops: [
        ["Crawford Market", [18.9474,72.8347], "Explore a produce market", "Shopping", "morning", 65, [0,0], false, "Look for the old market’s exterior details before exploring the fruit stalls."], // Q5182895
        ["Chhatrapati Shivaji Maharaj Terminus", [18.9398,72.8355], "Study the station skyline", "Culture", "afternoon", 40, [0,0], false, "Look up at the dome and turrets from a public pavement outside the working station."], // Q235884
        ["Flora Fountain", [18.9325,72.8317], "Sketch a stone fountain", "Art", "afternoon", 35, [0,0], false, "Pick a viewpoint from the footpath and trace the layered carvings in a notebook."], // Q5460296
        ["Oval Maidan", [18.9295,72.8289], "Walk past two architectural eras", "Culture", "evening", 60, [0,0], false, "Compare the Gothic and Art Deco façades from the pavements beside the open field."], // Q7113212
      ] },
    ],
  },
  Delhi: {
    country: 'India', center: [28.6129,77.2293], aliases: ["New Delhi","Old Delhi"],
    title: 'Delhi across the centuries',
    summary: 'Move from the Red Fort to New Delhi’s galleries and end among Nizamuddin’s gardens and monuments.',
    areas: [
      { locality: 'Old Delhi', theme: 'Red sandstone and spice stalls', stops: [
        ["Red Fort", [28.6558,77.2403], "Enter the Mughal citadel", "Culture", "morning", 140, [50,800], false, "Follow the public route from the main gate to the audience halls. Check closure days."], // Q45957
        ["Chandni Chowk", [28.656,77.2339], "Taste your way along Chandni Chowk", "Food", "afternoon", 75, [150,500], false, "Pick a busy counter for stuffed parathas or a fresh jalebi and leave room for tea."], // Q3236763
        ["Khari Baoli", [28.6579,77.2212], "Browse the spice market", "Shopping", "afternoon", 55, [0,0], false, "See the sacks of dried chillies and spices at the western end of Chandni Chowk."], // Q6400651
        ["Jama Masjid", [28.6508,77.2331], "Visit the mosque courtyard", "Culture", "morning", 55, [0,500], false, "Check prayer times and dress requirements in advance. Ask before taking photographs."], // Q233678
      ] },
      { locality: 'Central Delhi', theme: 'Galleries and New Delhi landmarks', stops: [
        ["Purana Qila", [28.6094,77.2442], "Walk the old fort grounds", "Culture", "morning", 90, [30,500], false, "Look for the massive gateways and the octagonal Sher Mandal building."], // Q1151529
        ["National Gallery of Modern Art", [28.6102,77.2344], "See modern Indian painting", "Art", "afternoon", 105, [20,700], true, "Explore the collection in Jaipur House and pick a favourite work to sketch later."], // Q1338832
        ["India Gate", [28.6129,77.2293], "Walk beside the memorial", "Relaxation", "evening", 65, [0,0], false, "Walk along the public lawns near Kartavya Path for a view down the central avenue."], // Q245347
      ] },
      { locality: 'Nizamuddin', theme: 'Garden tombs and shaded paths', stops: [
        ["Humayun’s Tomb", [28.5933,77.2506], "Explore a Mughal garden tomb", "Culture", "morning", 105, [40,800], false, "Follow the water channels towards the tomb and look for the symmetrical garden layout."], // Q189648
        ["Sunder Nursery", [28.5969,77.2453], "Take a garden break", "Nature", "afternoon", 90, [50,500], false, "Find the old monuments set among native plants and shaded walking paths."], // Q15628824
        ["Hazrat Nizamuddin Dargah", [28.5913,77.2418], "Explore the lanes around the shrine", "Culture", "evening", 60, [0,0], false, "Follow the market streets to the dargah, observing entry rules and giving worshippers space."], // Q2983384
      ] },
      { locality: 'Connaught Place', theme: 'A stepwell and colonnades', stops: [
        ["Agrasen Ki Baoli", [28.6261,77.225], "Find the hidden stepwell", "Culture", "morning", 45, [0,0], false, "Take in the rows of arches from the top of the steps."], // Q4693773
        ["Janpath", [28.6278,77.219], "Browse Janpath market", "Shopping", "afternoon", 65, [0,0], false, "Look for embroidered fabrics and homewares in the stalls near Connaught Place."], // Q3635068
        ["Connaught Place", [28.6328,77.2197], "An evening in the inner circle", "Nightlife", "evening", 90, [200,900], true, "Walk the colonnades and stop for dinner or coffee at a café on the circle."], // Q2341950
      ] },
      { locality: 'South Delhi', theme: 'A morning among the monuments', stops: [
        ["Lodhi Garden", [28.5944,77.22], "Watch for birds in Lodhi Garden", "Nature", "morning", 85, [0,0], false, "Take a circuit around the pond and the domed monuments before the day gets warm."], // Q2985076
        ["Safdarjung’s Tomb", [28.5893,77.2106], "Visit a sandstone mausoleum", "Culture", "afternoon", 70, [25,500], false, "Look across the formal garden from the gateway towards the central dome."], // Q375624
        ["Khan Market", [28.6003,77.2268], "Pick a book and stop for tea", "Food", "evening", 75, [200,650], true, "Browse a bookshop, then settle into a café above the market lanes."], // Q6400083
      ] },
      { locality: 'Mehrauli', theme: 'The Qutb complex and nearby ruins', stops: [
        ["Qutb Minar", [28.5244,77.1852], "Visit the Qutb complex", "Culture", "morning", 95, [50,800], false, "Look for the changing fluting along the tower and the iron pillar in the courtyard."], // Q187635
        ["Mehrauli Archaeological Park", [28.5208,77.1867], "Follow a heritage trail", "Adventure", "afternoon", 90, [0,0], false, "Check local access and take a marked path through the ruins in daylight."], // Q6809814
      ] },
    ],
  },
  Kochi: {
    country: 'India', center: [9.9659,76.2411], aliases: ["Cochin","Fort Kochi"],
    title: 'Kochi along the water',
    summary: 'Walk the lanes of Fort Kochi and Mattancherry, then cross to Ernakulam for gardens, tea and a waterfront promenade.',
    areas: [
      { locality: 'Fort Kochi', theme: 'Steeples by the shore', stops: [
        ["St Francis Church", [9.9659,76.2411], "Look inside St Francis Church", "Culture", "morning", 45, [0,0], true, "Visit outside service times and look for the stone inscriptions in the church."], // Q3595372
        ["Santa Cruz Basilica", [9.965,76.243], "Find the painted ceilings", "Art", "afternoon", 50, [0,0], true, "Look up at the decorative details in the nave. Respect worship and photography rules."], // Q2942478
        ["Fort Kochi Beach", [9.9637,76.2375], "Follow the shore towards the fishing nets", "Nature", "evening", 70, [0,0], false, "Leave time before sunset to walk towards the cantilevered frames along the waterfront."], // Q18355921
        ["Indo-Portuguese Museum", [9.9621,76.24], "Discover local church art", "Art", "afternoon", 65, [25,250], true, "Look for carved panels and metalwork from churches of the region."], // Q6025543
      ] },
      { locality: 'Mattancherry', theme: 'Murals and merchant lanes', stops: [
        ["Mattancherry Palace", [9.9583,76.2594], "Study Kerala murals", "Art", "morning", 85, [10,300], true, "Compare the wall paintings with the portraits of Kochi’s rulers. Check closure days."], // Q1267941
        ["Paradesi Synagogue", [9.9572,76.2594], "Visit the historic synagogue", "Culture", "afternoon", 50, [10,250], true, "Check visiting hours before walking over to see the tiled floor and hanging lamps.", "Explore the nearby antique shops if closed."], // Q3495970
        ["Mattancherry", [9.9625,76.2542], "Browse the old trading streets", "Shopping", "afternoon", 65, [0,0], false, "Follow the lanes around Jew Town and look for spice shops and antique dealers."], // Q3595691
      ] },
      { locality: 'Ernakulam', theme: 'A city on the backwaters', stops: [
        ["Ernakulam Shiva Temple", [9.9685,76.2824], "Explore the temple precinct", "Culture", "morning", 50, [0,0], false, "Walk the streets around the shrine and check the dress code and entry rules."], // Q5392594
        ["Subhash Bose Park", [9.9706,76.2794], "Rest under the trees", "Relaxation", "afternoon", 60, [0,0], false, "Find a shaded bench with a view towards the water and watch the boats go by."], // Q141457678
        ["Marine Drive", [9.98,76.275], "Chai on the waterfront", "Food", "evening", 75, [50,300], false, "Follow the promenade and pause for tea with a banana fritter from a nearby stall."], // Q5122325
      ] },
      { locality: 'Vypin Island', theme: 'A day north of the harbour', stops: [
        ["Pallipuram Fort", [10.1701,76.181], "Explore a small island fort", "Culture", "morning", 70, [0,200], false, "Allow extra travel time from town and check public access to the hexagonal fort."], // Q3595357
        ["Cherai Beach", [10.1423,76.1783], "Listen to the surf at Cherai", "Nature", "afternoon", 90, [0,0], false, "Walk along the seafront, take a shaded break and arrange the ride back before dusk."], // Q10957902
      ] },
      { locality: 'Tripunithura', theme: 'A royal collection', stops: [
        ["Hill Palace Museum", [9.9528,76.3639], "Explore the palace estate", "Culture", "morning", 140, [50,500], true, "Set aside the morning for a trip east of Kochi to see the former royal collections."], // Q5762228
      ] },
    ],
  },
  Kyoto: {
    country: 'Japan', center: [35.005,135.7661], aliases: [],
    title: 'Kyoto at walking pace',
    summary: 'Explore Higashiyama on foot, stop for small bites in the centre and follow a canal between two temple gardens in the east.',
    areas: [
      { locality: 'Higashiyama', theme: 'Temple terraces and old lanes', stops: [
        ["Kiyomizu-dera", [34.9948,135.785], "Look out from the wooden stage", "Culture", "morning", 95, [250,700], false, "Take the uphill approach early, then follow the public temple path for views over Kyoto."], // Q221716
        ["Sannenzaka", [34.9965,135.7809], "Browse ceramic shops", "Shopping", "afternoon", 75, [0,0], false, "Follow the stone slope downhill past pottery and sweet shops. Keep the narrow lane clear."], // Q11574990
        ["Gion", [35.0035,135.775], "An evening walk through Gion", "Nightlife", "evening", 70, [0,0], false, "Stay on public streets, respect private lanes and avoid photographing residents and performers."], // Q926312
        ["Maruyama Park", [35.0033,135.7814], "Rest in the park", "Relaxation", "afternoon", 60, [0,0], false, "Take a quiet path among the trees near Yasaka Shrine."], // Q1108695
        ["Yasaka Shrine", [35.0036,135.7785], "See the lanterns", "Culture", "evening", 45, [0,0], false, "Wander the open paths by the shrine’s lantern-lined stage, keeping worship areas clear."], // Q692714
      ] },
      { locality: 'Central Kyoto', theme: 'Palace floors, pickles and manga', stops: [
        ["Nijo Castle", [35.0142,135.7475], "Explore the shogun’s palace", "Culture", "morning", 120, [750,1500], true, "Check palace admission and look for painted screens and the famous squeaking floors."], // Q1013399
        ["Nishiki Market", [35.005,135.7661], "Build a market lunch", "Food", "afternoon", 70, [600,1800], true, "Try pickles, tamagoyaki or sweets in small portions. Eat at the stall before moving on."], // Q11650434
        ["Kyoto International Manga Museum", [35.0117,135.7592], "Explore Japanese comics", "Art", "afternoon", 95, [600,1200], true, "Browse the wall of books and look for translated titles and special exhibitions."], // Q783923
        ["Pontocho", [35.008,135.7711], "Pick a place for supper", "Nightlife", "evening", 90, [1200,4000], true, "Compare posted menus in the narrow restaurant lane. Confirm any table charges before sitting down."], // Q536881
      ] },
      { locality: 'Northern Higashiyama', theme: 'A garden and the Philosopher’s Path', stops: [
        ["Ginkaku-ji", [35.0267,135.7983], "See the Silver Pavilion gardens", "Culture", "morning", 80, [300,700], false, "Look for the carefully shaped sand and follow the garden path around the pavilion."], // Q257473
        ["Philosopher’s Path", [35.0251,135.7962], "Walk south along the canal", "Nature", "afternoon", 90, [0,0], false, "Start by Ginkaku-ji and take the tree-lined path south, leaving space for local walkers."], // Q1510488
        ["Nanzen-ji", [35.0111,135.7942], "Find the brick aqueduct", "Art", "afternoon", 60, [0,0], false, "Explore the public grounds and see how the brick arches frame the temple buildings. Paid gardens are optional."], // Q1089767
      ] },
      { locality: 'Southern Kyoto', theme: 'Shrines and maple trees', stops: [
        ["Fushimi Inari Taisha", [34.9672,135.7734], "Follow the torii uphill", "Adventure", "morning", 130, [0,0], false, "Choose a turnaround point on the signed shrine trail and allow time for the descent."], // Q714828
        ["Tofuku-ji", [34.9757,135.7737], "Explore the temple gardens", "Nature", "afternoon", 85, [350,1200], false, "Check separate tickets for the bridge and gardens and take in the maples across the valley."], // Q2166743
        ["Sanjusangen-do", [34.9879,135.7717], "See the rows of Kannon figures", "Art", "afternoon", 70, [350,800], true, "Leave time for the ride north and check last entry. Put cameras away inside the hall."], // Q653319
      ] },
      { locality: 'Arashiyama', theme: 'A garden in western Kyoto', stops: [
        ["Tenryu-ji", [35.016,135.6738], "Visit the pond garden", "Nature", "morning", 80, [300,900], false, "Find the view across the pond where the hills rise behind the temple garden."], // Q1759226
      ] },
    ],
  },
  Tuscany: {
    country: 'Italy', center: [43.7731,11.2569], aliases: ["Toscana"],
    title: 'Three Tuscan cities',
    summary: 'Allow a day each for Florence, Siena and Pisa. Arrange intercity trains or buses separately and check museum reservations before you travel.',
    areas: [
      { locality: 'Florence', theme: 'Marble façades and the Arno', stops: [
        ["Florence Cathedral", [43.7731,11.2569], "Study the Duomo exterior", "Culture", "morning", 60, [0,0], false, "Circle the cathedral to see the patterned marble and Brunelleschi’s dome from the piazza."], // Q191739
        ["Uffizi Gallery", [43.7683,11.2553], "Meet the Renaissance painters", "Art", "afternoon", 145, [1500,4000], true, "Book ahead, choose a few rooms and leave time for Botticelli and the view towards the river.", "Explore the outdoor sculptures of Piazza della Signoria."], // Q51252
        ["Ponte Vecchio", [43.768,11.2532], "Cross the medieval bridge", "Relaxation", "evening", 45, [0,0], false, "Look out across the Arno from the open stretch between the goldsmiths’ shops."], // Q208633
        ["Mercato Centrale", [43.7767,11.2533], "Taste a Florentine lunch", "Food", "afternoon", 65, [800,2200], true, "Choose a bakery or deli for schiacciata filled with local produce."], // Q3854843
        ["Piazza della Signoria", [43.7697,11.2556], "Spot sculpture in the piazza", "Art", "evening", 55, [0,0], false, "Look at the sculptures under the open loggia and the crenellations of Palazzo Vecchio."], // Q849846
      ] },
      { locality: 'Siena', theme: 'From the Duomo to the Campo', stops: [
        ["Siena Cathedral", [43.3176,11.3287], "See Siena’s striped cathedral", "Art", "morning", 90, [500,2000], true, "Look for the alternating bands of dark and pale stone and check access to the decorated floor."], // Q282554
        ["Palazzo Pubblico", [43.318,11.3319], "Explore the civic museum", "Culture", "afternoon", 80, [800,1800], true, "Find the painted halls of Siena’s town hall. Check which frescoes are on view."], // Q1190961
        ["Piazza del Campo", [43.3184,11.3315], "Enjoy the evening on the Campo", "Relaxation", "evening", 60, [0,0], false, "Take in the curve of the brick square and watch the light move across the tower."], // Q1061229
        ["Fortezza Medicea", [43.3223,11.3236], "Walk the ramparts", "Nature", "afternoon", 70, [0,0], false, "Take a tree-lined circuit above the city and look back towards the cathedral."], // Q3748706
      ] },
      { locality: 'Pisa', theme: 'Towers, gardens and a quiet square', stops: [
        ["Leaning Tower of Pisa", [43.723,10.3966], "See the tower from the square", "Culture", "morning", 65, [0,0], false, "Compare the tilt of the tower with the lines of the cathedral from outside. Climbing requires a separate ticket."], // Q39054
        ["Botanical Garden of Pisa", [43.7198,10.3962], "Explore the university garden", "Nature", "afternoon", 85, [400,1200], false, "Walk through the historic plant collections a few streets south of the cathedral."], // Q894670
        ["Piazza dei Cavalieri", [43.7194,10.4], "Find the decorated palace front", "Art", "evening", 45, [0,0], false, "Pause in the square and look for the detailed patterns on Palazzo della Carovana."], // Q1784719
        ["Pisa Baptistery", [43.7233,10.3942], "Visit the domed baptistery", "Culture", "morning", 55, [700,1700], true, "Check ticket options and look for the carved pulpit inside the circular building."], // Q1278477
      ] },
      { locality: 'Lucca', theme: 'A walled city on foot', stops: [
        ["Walls of Lucca", [43.8433,10.5148], "Walk the city walls", "Adventure", "morning", 100, [0,0], false, "Follow the broad path on the ramparts and look down into gardens and courtyards."], // Q3078505
        ["Guinigi Tower", [43.8437,10.507], "Climb to the rooftop trees", "Nature", "afternoon", 60, [600,1200], false, "Check admission slots before taking the stairs to the trees above Lucca’s roofs."], // Q2265902
        ["Piazza dell’Anfiteatro", [43.8454,10.5061], "Pause for gelato in the oval piazza", "Food", "evening", 50, [300,800], false, "Find a gelateria nearby and walk the outline of the former amphitheatre."], // Q1067038
      ] },
    ],
  },
}
