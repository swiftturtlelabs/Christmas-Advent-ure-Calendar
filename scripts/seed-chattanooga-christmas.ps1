$key = $env:CAC_API_KEY
if (-not $key) { throw "Set CAC_API_KEY" }
$base = "https://us-central1-christmas-advent-ure-calendar.cloudfunctions.net/api"
$headers = @{ "X-Api-Key" = $key; "Content-Type" = "application/json" }
$year = 2026
$title = "Chattanooga Christmas"

# From: chattanooga-christmas-description-diff CSV (Dec 1–24, 2026).
$days = @(
  @{ dayNumber = 1; title = "SAU Christmas Tree Lighting"; message = "Christmas starts with a glow at the University" }
  @{ dayNumber = 2; title = "Decorate the Tree"; message = "Let's make the house a cozy christmas home!" }
  @{ dayNumber = 3; title = "Bake Neighborhood Goodies"; message = "Bake something good to warm hearts around" }
  @{ dayNumber = 4; title = "Deliver Neighborhood Goodies"; message = "Deliver Christmas magic through your delicious treats" }
  @{ dayNumber = 5; title = "Christmas on the Mountain"; message = "Spend the day at Fall Creek Falls: Santa photos, crafts, live music, cabin tours, and a lantern hike if you can snag a spot!" }
  @{ dayNumber = 6; title = "Burks Live Nativity & Fun Run"; message = "It's Fun to Run at Little Debbie Park" }
  @{ dayNumber = 7; title = "Holiday Window Hunt"; message = "Stroll downtown and crown the best decorated window—silly scores encouraged." }
  @{ dayNumber = 8; title = "Cocoa & Carols"; message = "Sing a few carols (on-key optional) while sipping something warm." }
  @{ dayNumber = 9; title = "Christmas Shopping"; message = "No need to delay, Soon it will be Christmas Day!" }
  @{ dayNumber = 10; title = "Nutcracker"; message = "A classic! Go to the ballet or watch from home..." }
  @{ dayNumber = 11; title = "Make Christmas Cards"; message = "Spread cheer through fun and fancy notes!" }
  @{ dayNumber = 12; title = "Hot Chocolate"; message = "Cozy up and enjoy a warm cup of hot cocoa" }
  @{ dayNumber = 13; title = "Collegedale Christmas Parade"; message = "Enjoy the Collegedale Parade with Little Debbie!" }
  @{ dayNumber = 14; title = "Ice Skating"; message = "Take the family skating at Ice on the Landing" }
  @{ dayNumber = 15; title = "Christmas Dates"; message = "Once a month we steal away—`njust kids and us, a special day.`nPick a treat, dress up a bit;`nmake tonight's date feel like a hit." }
  @{ dayNumber = 16; title = "Board Game Blitz"; message = "Pull out a favorite game and play until someone claims victory (or snacks win)." }
  @{ dayNumber = 17; title = "Pajama Dance Party"; message = "Blast a holiday playlist and dance in pajamas until the giggles take over." }
  @{ dayNumber = 18; title = "Holiday Mini Vacation"; message = "Book a spontaneous Holiday Weekend BnB" }
  @{ dayNumber = 19; title = "Holiday Hike"; message = "Found a nice place to enjoy nature on a hike" }
  @{ dayNumber = 20; title = "Final Vacation Fun"; message = "Find your final thing to do on your mini-vacay" }
  @{ dayNumber = 21; title = "Gratitude Circle"; message = "Share one thing you're thankful for this year—go around until everyone has had a turn." }
  @{ dayNumber = 22; title = "Gift Wrapping"; message = "Wrap those gifts sitting in the closet. They deserve better!" }
  @{ dayNumber = 23; title = "Drive to Look at Lights"; message = "Drive (or walk) and enjoy the Christmas lights." }
  @{ dayNumber = 24; title = "Christmas Eve Tradition"; message = "If your family already has a Christmas Eve tradition, do it tonight with your whole heart. If you don't have one yet, invent one—read a favorite story, light candles, leave cookies for Santa, or take a quiet walk under the lights. Start something you'll want to do again next year." }
)

$createBody = @{ title = $title; year = $year } | ConvertTo-Json
$created = Invoke-RestMethod -Uri "$base/v1/calendars" -Method POST -Headers $headers -Body $createBody
$slug = $created.calendar.slug
$bulkBody = @{ days = $days } | ConvertTo-Json -Depth 5
$result = Invoke-RestMethod -Uri "$base/v1/calendars/$slug/days" -Method PUT -Headers $headers -Body $bulkBody

Write-Host "Created: $title"
Write-Host "Slug: $slug"
Write-Host "Days: $($result.days.Count)"
Write-Host "Public: https://christmasadventurecalendar.com/c/$slug"
Write-Host "Add this slug to src/lib/stockCalendars.ts"
