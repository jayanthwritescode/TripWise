# TripWise offline guides

Choose **View all trips** on the home page to open one of ten editable three-day samples. For your own dates, enter a supported destination and choose the local option in the planner. Both features work without a provider account or an AI request.

The [catalogue](../src/local/guides.ts) contains 149 original activity suggestions. Each sample uses the first three stops in each of the first three groups for that destination. Local recommendations draw from the full catalogue. These are suggestions for a visit, so confirm opening days, access, tickets, safety and transfers before setting out.

| Guide | Stops | Destination references |
| --- | ---: | --- |
| Gokarna | 12 | Karnataka Tourism on [temples, beaches and Mirjan Fort](https://karnatakatourism.org/en/destinations/gokarna/) and [Yana](https://karnatakatourism.org/en/attractions/yana-caves/), Incredible India on [Kudle](https://www.incredibleindia.gov.in/en/karnataka/gokarna/kudle-beach) |
| Goa | 14 | Goa Tourism Development Corporation on [Fontainhas](https://goa-tourism.com/popular-destination/experience-fontainhas/), [Bom Jesus](https://goa-tourism.com/church/basilica-of-bom-jesus/), [St Cajetan’s](https://goa-tourism.com/church/st-cajetans-church/), [Aguada](https://goa-tourism.com/fort/fort-aguada/) and [Vagator](https://goa-tourism.com/beach/vagator/) |
| Jaipur | 14 | [Rajasthan Tourism](https://www.tourism.rajasthan.gov.in/jaipur.html) and [Incredible India](https://www.incredibleindia.gov.in/en/rajasthan/jaipur.html) |
| Bengaluru | 15 | Karnataka Tourism on [the city](https://karnatakatourism.org/en/destinations/bengaluru/), [Lalbagh](https://karnatakatourism.org/en/attractions/lalbagh-botanical-garden/) and [Cubbon Park](https://karnatakatourism.org/en/attractions/cubbon-park/) |
| Udaipur | 15 | Rajasthan Tourism on [the city's landmarks](https://www.tourism.rajasthan.gov.in/udaipur.html) and [Fateh Sagar](https://www.tourism.rajasthan.gov.in/fateh-sagar-lake.html) |
| Mumbai | 16 | Maharashtra Tourism on [Mumbai City](https://maharashtratourism.gov.in/districts/mumbai-city/) and [the suburbs](https://maharashtratourism.gov.in/districts/mumbai-suburban/) |
| Delhi | 18 | Delhi Tourism’s [Metro itinerary](https://delhitourism.gov.in/itinerary/metro_itinerary.html), [India Gate](https://www.delhitourism.gov.in/dt/explore_the_city/india_gate.html) and [Sunder Nursery](https://delhitourism.gov.in/entertainment/sunder_nursery.html) |
| Kochi | 13 | Kerala Tourism on [Fort Kochi](https://www.keralatourism.org/destination/fort-kochi/422/), [Mattancherry](https://www.keralatourism.org/destination/jew-town-mattancherry/416/), [Marine Drive](https://www.keralatourism.org/kochi/marine-drive-ernakulam.php), [Cherai](https://www.keralatourism.org/muziris/beaches/cherai) and [Pallipuram Fort](https://www.keralatourism.org/muziris/historical-sites/pallipuram-fort) |
| Kyoto | 16 | Kyoto City Tourism Association’s [local travel guide](https://kyoto.travel/en/getting-around/), [visitor guidance](https://kyoto.travel/en/travel-inspiration/things-to-keep-in-mind-while-exploring-kyoto-and-its-kiyomizu-arashiyama-and-gion-areas/) and [Nishiki Market](https://kyoto.travel/en/destinations/kyoto-nishiki-food-market/) |
| Tuscany | 16 | Visit Tuscany on [the historic centres](https://www.visittuscany.com/en/ideas/tuscany-world-heritage-site/), [Pisa’s botanical garden](https://www.visittuscany.com/en/attractions/botanical-garden-and-museum-in-pisa/) and [Lucca](https://www.visittuscany.com/en/attractions/the-roman-amphitheater-of-lucca/) |

## How suggestions work

- The [local planner](../src/local/index.ts) uses inclusive travel dates, pace, daily activity budget per person and interest tags. Free-text preferences remain notes for the traveller to check. An unknown destination returns no match, allowing manual planning anywhere.
- Each day stays within one geographic group. In Tuscany this keeps visits to Florence, Siena, Pisa and Lucca on separate days. The planner compares combinations of nearby stops, prioritising interest matches, varied time windows and short transfers. It chooses a fresh area in a close tie and removes selected stops from later days.
- Relaxed, balanced and packed days allow up to 2, 3 and 5 stops respectively. The selection budgets are 240, 390 and 540 minutes, including a rough allowance of 15 minutes per move plus four minutes per straight-line kilometre. These are planning assumptions. The editor handles exact placement, breaks and fixed bookings separately. See [travel services](TRAVEL_SERVICES.md) for actual routing and weather options.
- Costs are indicative per-person activity allowances in INR, including for Italy and Japan. ₹0 for a walk or a market visit assumes no purchases. Transport, lodging and unlisted meals are extra. No live exchange rates, ticket inventory or venue schedules are used. A positive target caps the sum of the upper estimates per day. Leaving it blank or entering zero removes that limit.
- Longer trips spread out a finite selection of stops. A very small budget can leave open days. Add your own stops or increase the target when creating another itinerary.

## Location data and maintenance

Map pins are approximate points for orientation. The pin for a lake may be in the water and the pin for a district can be far from a particular restaurant. Use the place name to check entrances and routes. The city overview uses a representative point, such as central Florence for Tuscany or Panaji for Goa. Stop pins require an exact match after normalising spelling, accents and punctuation. Model output never supplies coordinates.

Most coordinates are rounded from [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) structured data (CC0). Each Q number beside a catalogue row identifies its source. For instance, see [Hawa Mahal, Q836531](https://www.wikidata.org/wiki/Q836531#P625) under coordinate location (P625).

Additional location checks include [Chippalakatti et al., table 1](https://www.vliz.be/imisdocs/publications/418394.pdf#page=2) for the Karnataka coastline, [IISc’s Kotiteertha study](https://wgbis.ces.iisc.ac.in/biodiversity/sahyadri_enews/newsletter/issue52/article1/index.html) for the temple pond, [Kudle Beach](https://bukmytrips.com/india/gokarna/kudle-beach) for the café area, [St Cajetan’s Church](https://gogoanow.com/item/st-cajetan-church-old-goa/), [Johari Bazaar](https://www.latlong.net/place/johari-bazar-road-jaipur-rajasthan-india-11896.html) and [Masala Chowk](https://indiarestros.com/r/masala-chowk-saraogi-mansion-mall-669qzqsh4b).

When updating the catalogue, keep groups to five stops or fewer, use distinct location names per guide, recheck coordinates and record the source. Run `npx vitest run tests/local.test.ts` to check schema compliance, samples, map coverage, cost limits, interest selection, scheduling and ten-day trips.
