# Climbing route map

A web page that shows the routes at the Rockville Climbing Center and their grades,
as a map and as a list. An unofficial learning project.

| File | What it does |
| --- | --- |
| `index.html` | What is on the page: the title, buttons and empty boxes for the map and list |
| `style.css` | How it looks: colors, sizes and layout |
| `app.js` | What it does: loads the routes, draws them and reacts to taps |
| `routes.json` | The route data: rope, grade and hold color for each route |
| `fetch_routes.py` | Reads the gym's public sheet and writes `routes.json` |
| `.github/workflows/update.yml` | Runs that script every morning on GitHub and publishes the site |

The route data updates itself every morning at about 6:00 AM Eastern. Each run compares the
sheet with the day before and records any routes added or removed under `changes` in
`routes.json`. The dates are when a change was detected, not when the gym made it.

Source: the [gym's routes page](https://www.rockvilleclimbing.com/routes/#current-routes).
The tag on the wall wins.
