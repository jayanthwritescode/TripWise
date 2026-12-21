# Travel services

The day route, weather panel and booking tools work independently of generation. Opening an itinerary only reads local data. The visitor chooses whether to request a map, check the forecast or visit a provider. No travel API keys or paid Google grounding are involved.

## Routes and maps

- Use **Google Maps directions** for actual routing in a new tab or the visitor's maps app. [Google's Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) need no API key, project or billing account. Each link follows the displayed order and uses place text, so check ambiguous matches before setting out. A link contains at most three intermediate waypoints for mobile browsers. Longer days have overlapping links that meet at the same stop. Extremely long names can exceed Google's 2,048-character limit even for two stops. Individual search links remain available. Travel times from Google do not feed back into the schedule.
- **Load OpenStreetMap** imports Leaflet and requests only the visible tiles. Approximate numbered pins come from [the local catalogue](DESTINATIONS.md). A missing pin means that the stop has no local match. If all stops match, a local straight-line estimate shows the approximate scale of the day. With no matches, the map uses the catalogue area's centre when available. For other destinations, **Find city** offers a selection of city centres. No stop locations are inferred from the city.
- The [OSM Foundation tile policy](https://operations.osmfoundation.org/policies/tiles/) permits normal interactive viewing subject to capacity. Keep visible attribution, the browser's default user agent and an accurate origin referrer. Allow `https://tile.openstreetmap.org` in CSP `img-src`. Respect HTTP caching. Never prefetch, scrape, archive tiles or run automated tests against the real tile service. The itinerary and its ordered list of places stay usable without the map.

## Weather

The free [Open-Meteo terms](https://open-meteo.com/en/terms) cover noncommercial use, such as a personal project without ads or subscriptions. Set `VITE_WEATHER=false` in the frontend build environment and rebuild to disable forecasting and city lookup if ineligible or nearing limits. Keep usage below 600 calls per minute, 5,000 per hour, 10,000 per day and 300,000 per month. Limits can apply to IPs and the whole application. The tab cache reduces repeat requests but cannot enforce an application-wide quota. There is no automatic retry or paid fallback.

- For an unrecognised area, **Find city** sends the destination text to [Open-Meteo geocoding](https://open-meteo.com/en/docs/geocoding-api), which uses GeoNames. The visitor selects a match.
- **Check forecast** sends rounded coordinates of the first known stop, catalogue area or selected city to [Open-Meteo](https://open-meteo.com/en/docs). The request asks for up to 16 local calendar days without sharing the trip dates. TripWise matches the exact local date and rounds temperatures to whole degrees Celsius. The percentage is the maximum precipitation probability for that day. See the [data licence](https://open-meteo.com/en/licence).
- The browser caches successful responses in memory for 30 minutes. A missing date, service failure, timeout or unavailable connection leaves the itinerary intact. No AI forecasts or fabricated weather appear. Allow `https://geocoding-api.open-meteo.com` and `https://api.open-meteo.com` in CSP `connect-src`. Providers can see browser network information and may retain request logs.

## Flights and stays

All searches open external sites. **Copy search details** supplies the route, dates and counts for sites that drop parameters. Travellers count as adults. A one-day itinerary defaults to one hotel night and otherwise checkout equals the trip end date. Edit child ages, dates and room assignments with the provider. **Add a booking** records details manually. It makes no reservation.

| Provider | Context passed |
| --- | --- |
| [Google Flights](https://www.google.com/travel/flights) | A natural-language search with optional origin, destination, departure, optional return and adult count |
| [Skyscanner](https://www.skyscanner.co.in/) | Public search page. Enter details there. The [documented referral API](https://developers.skyscanner.net/docs/referrals/overview) requires a partner ID. |
| [Booking.com](https://www.booking.com/) | Public search form parameters for destination, check-in, checkout, adults and rooms. No affiliate or [Demand API](https://developers.booking.com/demand/docs/accommodations/search-examples) access. |
| [Google Hotels](https://www.google.com/travel/hotels) | A natural-language search with destination, stay dates and occupancy |
| [MakeMyTrip](https://www.makemytrip.com/) | City hotel pages for the eight Indian catalogue destinations, including [Kochi](https://www.makemytrip.com/hotels/cochin-hotels.html) and [Bengaluru](https://www.makemytrip.com/hotels/bangalore-hotels.html). Other destinations open the public search form. |

Google Travel and Booking.com public query strings are best effort. Their sites can ignore fields, redirect based on location, require consent or change URL formats. TripWise never claims live availability, quotes or completed purchases. External links use fixed HTTPS provider destinations. Trip details enter encoded query values, never executable markup or arbitrary model-provided URLs.

## Verification

Run `npx vitest run tests/travel.test.ts` for offline URL and mocked provider checks. In a manual preview, confirm that loading a trip alone sends no weather or tile requests. Choose a sample day, open the map and check marker order, pan, zoom and attribution. Follow directions and verify the stop names. If eligible, check a date inside the forecast window. Try an unmapped destination, offline mode and blocked third-party requests. Enter a departure city and room count, follow each provider link, and check the values that arrived without making a booking.
