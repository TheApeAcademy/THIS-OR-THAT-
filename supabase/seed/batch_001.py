"""Seed batch 001 - 200 house debates (@thisorthat).

Rows: (category_slug, post_type, prompt, options, extra)
  post_type: tot = this_or_that, multi = multi_choice, take = hot_take, quiz = trivia this_or_that
  extra (quiz only): (correct_index, play_subject, fun_fact)

Run: python3 supabase/seed/batch_001.py > batch_001.json
The house never votes or comments; duplicates of live topics are skipped at insert time.
"""
import json

T, M, H, Q = "tot", "multi", "take", "quiz"

ROWS = [
    # ---------------- sports (22) ----------------
    ("sports", T, "Who had the better peak?", ["Ronaldinho", "Zinedine Zidane"]),
    ("sports", T, "Best African footballer ever?", ["Samuel Eto'o", "George Weah"]),
    ("sports", T, "Which final would you rather win?", ["Champions League", "AFCON"]),
    ("sports", T, "Who's the better No. 9 right now?", ["Victor Osimhen", "Harry Kane"]),
    ("sports", T, "Greatest tennis player of all time?", ["Novak Djokovic", "Roger Federer"]),
    ("sports", T, "Better to watch live?", ["El Clásico", "North London Derby"]),
    ("sports", T, "Who wins a prime-for-prime fight?", ["Muhammad Ali", "Mike Tyson"]),
    ("sports", T, "Better NBA point guard?", ["Stephen Curry", "Magic Johnson"]),
    ("sports", T, "Who's the better young star?", ["Lamine Yamal", "Jude Bellingham"]),
    ("sports", T, "Best way to settle a draw in a final?", ["Penalties", "Replay the match"]),
    ("sports", T, "Better sprint king?", ["Usain Bolt", "Carl Lewis"]),
    ("sports", T, "Best football commentary language?", ["English", "Spanish"]),
    ("sports", T, "Which F1 rivalry was better?", ["Senna vs Prost", "Hamilton vs Verstappen"]),
    ("sports", T, "Better captain?", ["Kanu Nwankwo", "Jay-Jay Okocha"]),
    ("sports", M, "Best league in the world right now?", ["Premier League", "La Liga", "Serie A", "Bundesliga"]),
    ("sports", M, "Who's the best goalkeeper ever?", ["Gianluigi Buffon", "Manuel Neuer", "Lev Yashin", "Iker Casillas"]),
    ("sports", M, "Best Olympic sport to watch?", ["100m sprint", "Gymnastics", "Swimming", "Basketball"]),
    ("sports", M, "Which African team wins the next AFCON?", ["Nigeria", "Morocco", "Senegal", "Egypt"]),
    ("sports", H, "VAR has made football worse.", ["Agree", "Disagree"]),
    ("sports", H, "Penalty shootouts are a terrible way to decide a final.", ["Agree", "Disagree"]),
    ("sports", H, "Women's football deserves equal prime-time coverage.", ["Agree", "Disagree"]),
    ("sports", T, "Better training partner?", ["Morning run", "Evening gym session"]),

    # ---------------- music (20) ----------------
    ("music", T, "Who has the better catalogue?", ["Asake", "Seyi Vibez"]),
    ("music", T, "Better female voice?", ["Tiwa Savage", "Yemi Alade"]),
    ("music", T, "Which collab hits harder?", ["Burna Boy x Ed Sheeran", "Wizkid x Drake"]),
    ("music", T, "Better live performer?", ["Bruno Mars", "Beyoncé"]),
    ("music", T, "Which era of Afrobeats was better?", ["2010-2015", "2020-2025"]),
    ("music", T, "Better album?", ["Made in Lagos", "African Giant"]),
    ("music", T, "Who's the bigger pop star right now?", ["Sabrina Carpenter", "Chappell Roan"]),
    ("music", T, "Better UK artist?", ["Little Simz", "Raye"]),
    ("music", T, "Which sound takes over next?", ["Amapiano", "Afro-house"]),
    ("music", T, "Better rap verse writer?", ["J. Cole", "Kendrick Lamar"]),
    ("music", T, "Who's the bigger legend?", ["Bob Marley", "Michael Jackson"]),
    ("music", T, "Better way to hear a new album?", ["Front to back, no skips", "Shuffle the bangers"]),
    ("music", M, "Best Nigerian artist of all time?", ["Fela Kuti", "2Baba", "Wizkid", "Burna Boy"]),
    ("music", M, "Best music streaming app?", ["Spotify", "Apple Music", "Audiomack", "Boomplay"]),
    ("music", M, "Best song to start a party?", ["Afrobeats banger", "Amapiano log drum", "Hip-hop classic", "Old-school highlife"]),
    ("music", H, "Albums are dead - singles run the game now.", ["Agree", "Disagree"]),
    ("music", H, "Features are ruining solo albums.", ["Agree", "Disagree"]),
    ("music", H, "TikTok is the new radio, and that's a good thing.", ["Agree", "Disagree"]),
    ("music", T, "Better concert experience?", ["Standing in the crowd", "Seated with a view"]),
    ("music", T, "Better songwriter?", ["Adele", "Taylor Swift"]),

    # ---------------- food (20) ----------------
    ("food", T, "Better soup?", ["Afang", "Edikang Ikong"]),
    ("food", T, "Best swallow?", ["Semo", "Fufu"]),
    ("food", T, "Better street snack?", ["Boli and groundnut", "Corn and ube"]),
    ("food", T, "Better breakfast?", ["Akara and pap", "Bread and egg"]),
    ("food", T, "Which rice is better?", ["Ofada rice", "Coconut rice"]),
    ("food", T, "Better pepper soup?", ["Goat meat pepper soup", "Catfish pepper soup"]),
    ("food", T, "Best way to eat plantain?", ["Dodo", "Boli"]),
    ("food", T, "Better chicken?", ["Peri-peri", "Southern fried"]),
    ("food", T, "Better pizza topping?", ["Pepperoni", "BBQ chicken"]),
    ("food", T, "Better noodles?", ["Indomie", "Ramen from a restaurant"]),
    ("food", T, "Better sweet treat?", ["Chin chin", "Plantain chips"]),
    ("food", T, "Better drink?", ["Chapman", "Zobo"]),
    ("food", T, "Better dessert?", ["Cheesecake", "Tiramisu"]),
    ("food", M, "Best Nigerian soup?", ["Egusi", "Ogbono", "Banga", "Efo riro"]),
    ("food", M, "Best cuisine to try abroad?", ["Japanese", "Thai", "Lebanese", "Ethiopian"]),
    ("food", M, "Best party food?", ["Small chops", "Jollof and chicken", "Asun", "Moi moi"]),
    ("food", H, "Jollof tastes better the day after.", ["Agree", "Disagree"]),
    ("food", H, "Breakfast is the most overrated meal.", ["Agree", "Disagree"]),
    ("food", H, "Fine dining is mostly paying for the plate.", ["Agree", "Disagree"]),
    ("food", T, "Better midnight snack?", ["Noodles", "Cereal"]),

    # ---------------- movies & TV (18) ----------------
    ("movies", T, "Better Nollywood classic?", ["Living in Bondage", "Osuofia in London"]),
    ("movies", T, "Better Nollywood director?", ["Kunle Afolayan", "Kemi Adetiba"]),
    ("movies", T, "Better crime series?", ["Breaking Bad", "The Sopranos"]),
    ("movies", T, "Better fantasy series?", ["Game of Thrones", "The Witcher"]),
    ("movies", T, "Better animated movie?", ["The Lion King", "Coco"]),
    ("movies", T, "Better Spider-Man?", ["Tobey Maguire", "Tom Holland"]),
    ("movies", T, "Better villain?", ["Thanos", "The Joker"]),
    ("movies", T, "Better sitcom?", ["Friends", "The Office"]),
    ("movies", T, "Better Black Panther?", ["Black Panther", "Wakanda Forever"]),
    ("movies", T, "Better movie franchise?", ["John Wick", "The Bourne films"]),
    ("movies", T, "Better anime?", ["Attack on Titan", "Demon Slayer"]),
    ("movies", T, "Better heist movie?", ["Ocean's Eleven", "Inside Man"]),
    ("movies", M, "Best Christopher Nolan film?", ["The Dark Knight", "Inception", "Interstellar", "Oppenheimer"]),
    ("movies", M, "Best streaming original?", ["Stranger Things", "Squid Game", "The Crown", "Wednesday"]),
    ("movies", H, "Most sequels should never have been made.", ["Agree", "Disagree"]),
    ("movies", H, "Nollywood is ready for an Oscar.", ["Agree", "Disagree"]),
    ("movies", H, "Watching on your phone is a real way to watch a film.", ["Agree", "Disagree"]),
    ("movies", T, "Better movie length?", ["Under 2 hours", "3-hour epic"]),

    # ---------------- gaming (18) ----------------
    ("gaming", T, "Better football game?", ["EA Sports FC", "eFootball"]),
    ("gaming", T, "Better shooter?", ["Call of Duty Warzone", "Fortnite"]),
    ("gaming", T, "Better open world?", ["Red Dead Redemption 2", "The Witcher 3"]),
    ("gaming", T, "Better Nintendo series?", ["Super Mario", "Pokémon"]),
    ("gaming", T, "Better racing series?", ["Forza Horizon", "Gran Turismo"]),
    ("gaming", T, "Better PlayStation exclusive?", ["Spider-Man 2", "Ghost of Tsushima"]),
    ("gaming", T, "Better way to play with friends?", ["Same couch", "Online party chat"]),
    ("gaming", T, "Better mobile game?", ["Call of Duty Mobile", "PUBG Mobile"]),
    ("gaming", T, "Better retro console?", ["PlayStation 2", "Nintendo 64"]),
    ("gaming", T, "Better boss fight style?", ["Hard but fair", "Epic spectacle"]),
    ("gaming", T, "Better game soundtrack?", ["Halo", "Final Fantasy VII"]),
    ("gaming", M, "Best GTA game?", ["GTA San Andreas", "GTA IV", "GTA V", "GTA Vice City"]),
    ("gaming", M, "Best battle royale?", ["Fortnite", "Apex Legends", "Warzone", "PUBG"]),
    ("gaming", M, "Best gaming setup upgrade?", ["Better monitor", "Better chair", "Better headset", "Better controller"]),
    ("gaming", H, "Microtransactions have ruined gaming.", ["Agree", "Disagree"]),
    ("gaming", H, "Mobile gamers are real gamers.", ["Agree", "Disagree"]),
    ("gaming", H, "Games are too long now.", ["Agree", "Disagree"]),
    ("gaming", T, "Better difficulty?", ["Souls-like punishing", "Chill and cozy"]),

    # ---------------- technology (18) ----------------
    ("technology", T, "Better AI assistant for everyday stuff?", ["Siri", "Google Assistant"]),
    ("technology", T, "Better budget phone brand?", ["Tecno", "Infinix"]),
    ("technology", T, "Better payment app?", ["OPay", "Moniepoint"]),
    ("technology", T, "Better ride-hailing app?", ["Uber", "Bolt"]),
    ("technology", T, "Better messaging habit?", ["Reply instantly", "Reply when free"]),
    ("technology", T, "Better laptop for students?", ["MacBook Air", "Chromebook"]),
    ("technology", T, "Better camera phone?", ["Google Pixel", "iPhone Pro"]),
    ("technology", T, "Better earbuds?", ["Sony WF-1000XM5", "AirPods Pro"]),
    ("technology", T, "Better way to learn a skill?", ["YouTube tutorials", "Paid online course"]),
    ("technology", T, "Better job in tech?", ["Software engineer", "Product designer"]),
    ("technology", T, "Better search?", ["Google", "Asking an AI"]),
    ("technology", M, "Most addictive app?", ["TikTok", "Instagram", "X", "YouTube"]),
    ("technology", M, "Best phone feature?", ["Battery life", "Camera", "Screen", "Storage"]),
    ("technology", M, "Most useful AI use?", ["Writing", "Coding", "Studying", "Planning"]),
    ("technology", H, "Phones should come with a built-in 'dumb mode'.", ["Agree", "Disagree"]),
    ("technology", H, "AI will create more jobs than it kills.", ["Agree", "Disagree"]),
    ("technology", H, "Kids under 13 shouldn't have smartphones.", ["Agree", "Disagree"]),
    ("technology", T, "Better phone case?", ["Bare phone", "Heavy-duty case"]),

    # ---------------- travel (18) ----------------
    ("travel", T, "Better beach holiday?", ["Zanzibar", "Mauritius"]),
    ("travel", T, "Better African city break?", ["Kigali", "Dakar"]),
    ("travel", T, "Better Asian city?", ["Tokyo", "Bangkok"]),
    ("travel", T, "Better European city?", ["Lisbon", "Barcelona"]),
    ("travel", T, "Better safari?", ["Maasai Mara", "Serengeti"]),
    ("travel", T, "Better travel style?", ["Every hour planned", "Go with the flow"]),
    ("travel", T, "Better flight?", ["Night flight", "Morning flight"]),
    ("travel", T, "Better stay?", ["Hotel", "Airbnb"]),
    ("travel", T, "Better holiday?", ["Detty December in Lagos", "Christmas in London"]),
    ("travel", T, "Better US city to visit?", ["Atlanta", "Houston"]),
    ("travel", T, "Better island?", ["Santorini", "Bali"]),
    ("travel", M, "Best African country to visit?", ["Morocco", "Kenya", "South Africa", "Ghana"]),
    ("travel", M, "Best travel buddy?", ["Best friend", "Partner", "Sibling", "Nobody - solo"]),
    ("travel", M, "Best part of a trip?", ["The food", "The people", "The views", "The nightlife"]),
    ("travel", H, "Airport food should cost the same as outside.", ["Agree", "Disagree"]),
    ("travel", H, "Reclining your plane seat is rude.", ["Agree", "Disagree"]),
    ("travel", H, "Japa is worth it.", ["Agree", "Disagree"]),
    ("travel", T, "Better souvenir?", ["Fridge magnet", "Local art"]),

    # ---------------- fashion (16) ----------------
    ("fashion", T, "Better wedding outfit for guys?", ["Agbada", "Tuxedo"]),
    ("fashion", T, "Better sneaker?", ["Air Force 1", "Adidas Samba"]),
    ("fashion", T, "Better African designer?", ["Orange Culture", "Thebe Magugu"]),
    ("fashion", T, "Better hairstyle?", ["Low cut", "Twists"]),
    ("fashion", T, "Better watch?", ["Rolex", "Apple Watch"]),
    ("fashion", T, "Better date-night look?", ["Dressed up", "Effortless casual"]),
    ("fashion", T, "Better fabric?", ["Aso-oke", "Kente"]),
    ("fashion", T, "Better bag?", ["Crossbody", "Backpack"]),
    ("fashion", T, "Better colour to wear?", ["Black", "White"]),
    ("fashion", T, "Better fit for jeans?", ["Straight leg", "Skinny"]),
    ("fashion", M, "Best accessory for an outfit?", ["Watch", "Chain", "Shades", "Cap"]),
    ("fashion", M, "Best luxury brand?", ["Gucci", "Prada", "Louis Vuitton", "Dior"]),
    ("fashion", H, "Crocs are fashion now. Accept it.", ["Agree", "Disagree"]),
    ("fashion", H, "Owambe dress codes have gone too far.", ["Agree", "Disagree"]),
    ("fashion", H, "Expensive clothes don't make you stylish.", ["Agree", "Disagree"]),
    ("fashion", T, "Better shoe for everyday?", ["Sneakers", "Loafers"]),

    # ---------------- cars (14) ----------------
    ("cars", T, "Better first car?", ["Toyota Corolla", "Honda Civic"]),
    ("cars", T, "Better SUV?", ["Toyota Highlander", "Lexus RX"]),
    ("cars", T, "Better luxury sedan?", ["Mercedes S-Class", "BMW 7 Series"]),
    ("cars", T, "Better electric car?", ["BYD Seal", "Tesla Model Y"]),
    ("cars", T, "Better for Lagos traffic?", ["Small hatchback", "Big SUV"]),
    ("cars", T, "Better sports car?", ["Porsche 911", "Chevrolet Corvette"]),
    ("cars", T, "Better pickup?", ["Toyota Hilux", "Ford Ranger"]),
    ("cars", T, "Better road trip music?", ["Your playlist", "Radio"]),
    ("cars", T, "Better car colour?", ["Matte black", "Pearl white"]),
    ("cars", M, "Best car brand for reliability?", ["Toyota", "Honda", "Lexus", "Mazda"]),
    ("cars", M, "Most iconic car ever?", ["Ford Model T", "VW Beetle", "Porsche 911", "Toyota Land Cruiser"]),
    ("cars", H, "Self-driving cars will be safer than humans within 10 years.", ["Agree", "Disagree"]),
    ("cars", H, "Tokunbo cars are better value than brand new.", ["Agree", "Disagree"]),
    ("cars", T, "Better way to get around a big city?", ["Drive yourself", "Ride-hailing"]),

    # ---------------- life & culture (18) ----------------
    ("life", T, "Better way to spend a Sunday?", ["Church then rest", "Brunch with friends"]),
    ("life", T, "Better first date?", ["Dinner", "Something active"]),
    ("life", T, "Better career path?", ["Your own business", "Stable 9-5"]),
    ("life", T, "Better way to save?", ["Savings app", "Esusu / ajo"]),
    ("life", T, "Better gift?", ["Something thoughtful", "Cash"]),
    ("life", T, "Better pet?", ["Dog", "Cat"]),
    ("life", T, "Better way to argue?", ["Talk it out now", "Cool off first"]),
    ("life", T, "Better living situation?", ["Live alone", "Live with friends"]),
    ("life", T, "Better age to get married?", ["Before 30", "After 30"]),
    ("life", T, "Better group chat role?", ["The planner", "The meme sender"]),
    ("life", T, "Better way to celebrate a birthday?", ["Big party", "Quiet dinner"]),
    ("life", M, "Best time of day?", ["Early morning", "Afternoon", "Evening", "Late night"]),
    ("life", M, "Best way to make friends as an adult?", ["Work", "Church or mosque", "Gym or sports", "Online"]),
    ("life", H, "Splitting the bill on a first date is fine.", ["Agree", "Disagree"]),
    ("life", H, "Social media did more harm than good.", ["Agree", "Disagree"]),
    ("life", H, "Being early is being on time.", ["Agree", "Disagree"]),
    ("life", H, "Your 20s are for building, not enjoying.", ["Agree", "Disagree"]),
    ("life", T, "Better way to rest?", ["Sleep in", "Wake early and chill"]),

    # ---------------- trivia (18) ----------------
    ("trivia", Q, "Which is the largest organ of the human body?", ["The skin", "The liver"],
     (0, "human-body", "Your skin makes up around 15% of your body weight. The liver is the largest internal organ.")),
    ("trivia", Q, "Which planet takes longer to spin once on its axis?", ["Venus", "Mercury"],
     (0, "space", "Venus takes about 243 Earth days to rotate once - longer than its 225-day year.")),
    ("trivia", Q, "Which is the only mammal capable of real powered flight?", ["The bat", "The flying squirrel"],
     (0, "animals", "Flying squirrels glide between trees. Bats are the only mammals that truly fly.")),
    ("trivia", Q, "Which is the longest river in Africa?", ["The Nile", "The Congo"],
     (0, "geography", "The Nile runs about 6,650 km. The Congo is the deepest river in the world.")),
    ("trivia", Q, "Which empire covered more land at its peak?", ["The Mongol Empire", "The Roman Empire"],
     (0, "history", "The Mongol Empire was the largest connected land empire in history, about 24 million km².")),
    ("trivia", Q, "Which came first?", ["Teaching at Oxford University", "The founding of the Aztec capital"],
     (0, "history", "Teaching at Oxford was happening by 1096. Tenochtitlan was founded in 1325.")),
    ("trivia", Q, "Which is the smallest bone in the human body?", ["The stapes (in the ear)", "The pinky toe bone"],
     (0, "human-body", "The stapes, in your middle ear, is only about 3 mm long.")),
    ("trivia", Q, "Which planet would float in a big enough bathtub?", ["Saturn", "Jupiter"],
     (0, "space", "Saturn's average density is lower than water's, so in theory it would float.")),
    ("trivia", Q, "Whose fingerprints are almost identical to ours?", ["Koalas", "Chimpanzees"],
     (0, "animals", "Koala fingerprints are so close to human ones that even experts struggle to tell them apart.")),
    ("trivia", Q, "Which is botanically a berry?", ["Banana", "Strawberry"],
     (0, "food", "Botanically, bananas count as berries - and strawberries don't.")),
    ("trivia", Q, "Which of these is actually a legume?", ["Peanut", "Almond"],
     (0, "food", "Peanuts grow underground in pods, just like beans and peas.")),
    ("trivia", Q, "Which country has more official languages?", ["Zimbabwe", "South Africa"],
     (0, "geography", "Zimbabwe's constitution recognises 16 official languages; South Africa has 12.")),
    ("trivia", Q, "What is the capital of Australia?", ["Canberra", "Sydney"],
     (0, "geography", "Canberra was purpose-built as a compromise between rivals Sydney and Melbourne.")),
    ("trivia", Q, "Which metal will melt in your hand?", ["Gallium", "Aluminium"],
     (0, "science", "Gallium melts at about 30°C, so the warmth of your palm is enough.")),
    ("trivia", Q, "Which was finished first?", ["Machu Picchu", "The Taj Mahal"],
     (0, "history", "Machu Picchu was built around 1450. The Taj Mahal was finished in 1653.")),
    ("trivia", Q, "Where was paper invented?", ["China", "Egypt"],
     (0, "history", "Paper came from Han-dynasty China around 105 AD. Egyptian papyrus is a different material.")),
    ("trivia", Q, "Which part of your body has no blood supply?", ["The cornea", "The earlobe"],
     (0, "human-body", "The cornea gets its oxygen straight from the air, so it can stay crystal clear.")),
    ("trivia", Q, "Which can sleep standing up?", ["A horse", "A dog"],
     (0, "animals", "Horses lock their legs to doze standing, but they lie down for deep sleep.")),
]


def main():
    out = []
    for row in ROWS:
        cat, kind, prompt, opts = row[:4]
        assert 2 <= len(opts) <= 4, row
        assert len(set(o.lower() for o in opts)) == len(opts), row
        assert all(1 <= len(o) <= 60 for o in opts), row
        assert len(prompt) <= 200, row
        item = {
            "category": cat,
            "post_type": {"tot": "this_or_that", "quiz": "this_or_that", "multi": "multi_choice", "take": "hot_take"}[kind],
            "prompt": prompt,
            "options": opts,
            "photos": kind not in ("take",),
        }
        if kind == "quiz":
            correct, subject, fact = row[4]
            # Alternate which side is right so the answer isn't always on the left.
            quiz_n = sum(1 for x in out if "correct_side" in x)
            if quiz_n % 2 == 1:
                item["options"] = opts[::-1]
                correct = 1 - correct
            item.update(correct_side="ab"[correct], subject=subject, fun_fact=fact)
        out.append(item)
    print(json.dumps(out, ensure_ascii=False))


if __name__ == "__main__":
    main()
