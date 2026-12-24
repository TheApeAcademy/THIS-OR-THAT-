"""Seed batch 002 - 50 house debates using every debate type (@thisorthat).

Ten each: Christmas, UK, African, Nigerian, and a mix of other categories.
Run: python3 supabase/seed/batch_002.py > batch_002.json
     python3 supabase/seed/load_batch.py batch_002.json 2 > batch_002.sql
Needs migration 0137 (Yes/No and Scale debates are told apart by question).

Predictions are settled by hand, signed in as the house account:
  UK title race           - when the 2026-27 Premier League season ends
  Best African Music      - Grammys, 7 February 2027
  Naira                   - CBN official rate, 31 January 2027
"""
import json

XMAS, UK, AFRICA, NAIJA = ["christmas"], ["uk"], ["africa"], ["nigeria"]
ROWS = []


def add(tags, category, post_type, prompt, options, **extra):
    ROWS.append({"category": category, "post_type": post_type, "prompt": prompt, "options": options, "tags": tags, "photos": False, **extra})


def poll(tags, cat, prompt, options, **extra):
    add(tags, cat, "this_or_that" if len(options) == 2 else "multi_choice", prompt, options, **extra)


def yes_no(tags, cat, prompt):
    add(tags, cat, "yes_no", prompt, ["Yes", "No"])


def ever(tags, cat, prompt):
    add(tags, cat, "yes_no", prompt, ["Guilty", "Never"], type_meta={"variant": "have_you_ever"})


def scale(tags, cat, prompt, left, right):
    add(tags, cat, "scale", prompt, [left, "2", "3", "4", right], type_meta={"left": left, "right": right})


def tier(tags, cat, prompt, items):
    add(tags, cat, "tier_list", prompt, items, type_meta={"tiers": ["S", "A", "B", "C", "D"]})


def ranked(tags, cat, prompt, options, **extra):
    add(tags, cat, "ranked_choice", prompt, options, **extra)


def take(tags, cat, statement):
    add(tags, cat, "hot_take", statement, ["Agree", "Disagree"])


def predict(tags, cat, prompt, options, locks, result):
    add(tags, cat, "prediction", prompt, options, locks=locks, type_meta={"resultAt": result})


def bracket(tags, cat, title, contenders):
    add(tags, cat, "bracket", title, contenders)


# ---------------- Christmas ----------------
bracket(XMAS, "music", "The ultimate Christmas song", [
    "All I Want for Christmas Is You", "Last Christmas", "Fairytale of New York", "Feliz Navidad",
    "Jingle Bell Rock", "Driving Home for Christmas", "Santa Tell Me", "Rockin' Around the Christmas Tree"])
tier(XMAS, "movies", "Tier the Christmas films", [
    "Home Alone", "Elf", "The Grinch", "Die Hard", "Love Actually", "The Polar Express",
    "The Nightmare Before Christmas", "The Holiday"])
scale(XMAS, "movies", "How much of a Christmas film is Die Hard?", "Not at all", "The best one")
ranked(XMAS, "food", "Rank the Christmas plate", ["Roast potatoes", "Turkey", "Stuffing", "Pigs in blankets", "Brussels sprouts"], photos=True)
ever(XMAS, "life", "Have you ever regifted a present?")
yes_no(XMAS, "travel", "Would you spend Christmas on a beach, away from family?")
poll(XMAS, "life", "When do presents get opened?", ["Christmas Eve", "As soon as I wake up", "After lunch", "In the evening"])
take(XMAS, "life", "Christmas decorations before December should be banned.")
scale(XMAS, "fashion", "Matching family Christmas pyjamas?", "Cringe", "Adorable")
poll(XMAS, "food", "What's the Christmas main?", ["Roast turkey", "Glazed ham"])

# ---------------- UK ----------------
tier(UK, "food", "Tier the British classics", [
    "Sunday roast", "Full English", "Fish and chips", "Beans on toast", "Chicken tikka masala",
    "Shepherd's pie", "Toad in the hole", "Jacket potato"])
take(UK, "food", "Milk goes in before the teabag.")
ranked(UK, "travel", "Rank these UK cities for a weekend away", ["Edinburgh", "Manchester", "Bristol", "Liverpool", "Brighton"], photos=True)
poll(UK, "food", "What do you call a bread roll?", ["Bap", "Barm", "Cob", "Batch", "Bun", "It's just a roll"])
scale(UK, "travel", "Talking to strangers on the Tube?", "Never", "Say hello")
ever(UK, "life", "Have you ever apologised to someone who bumped into you?")
predict(UK, "sports", "Who wins the 2026-27 Premier League?", ["Arsenal", "Manchester City", "Liverpool", "Brighton", "Someone else"],
        "2027-01-20T18:00:00Z", "2027-05-31")
poll(UK, "life", "Which supermarket would you keep if the rest closed?", ["Tesco", "Aldi", "Lidl", "Sainsbury's", "M&S", "Waitrose"])
poll(UK, "music", "Which UK sound still goes harder?", ["UK garage", "Grime"])
scale(UK, "movies", "Love Island is…", "Underrated", "Overrated")

# ---------------- African ----------------
bracket(AFRICA, "food", "Africa's best street food", [
    "Suya", "Kelewele", "Bunny chow", "Rolex (Uganda)", "Koshari", "Mandazi", "Vetkoek", "Akara"])
tier(AFRICA, "travel", "Tier these African trips", [
    "Cape Town", "Marrakech", "Accra", "Kigali", "Nairobi", "Zanzibar", "Cairo", "Dakar"])
ranked(AFRICA, "food", "Rank these African dishes", ["Jollof rice", "Injera", "Tagine", "Nyama choma", "Bobotie"], photos=True)
predict(AFRICA, "music", "Who wins Best African Music Performance at the 2027 Grammys?", [
    "Asake - Gratitude", "Wizkid & Asake - Jogodo", "Tems - Big Daddy", "Angélique Kidjo & Ayra Starr - Aye Kan",
    "King Ayisoba - No Tradition, No Africa"], "2027-01-20T18:00:00Z", "2027-02-08")
yes_no(AFRICA, "travel", "Should every African be able to travel across Africa without a visa?")
take(AFRICA, "music", "Amapiano is bigger than Afrobeats now.")
scale(AFRICA, "technology", "Where is Africa on mobile money, next to the rest of the world?", "Behind", "Miles ahead")
poll(AFRICA, "music", "Which sound owns the party?", ["Afrobeats", "Amapiano", "Bongo Flava", "Coupé-décalé", "Highlife"])
poll(AFRICA, "travel", "Which safari would you book?", ["Serengeti National Park", "Kruger National Park"], photos=True)
poll(AFRICA, "sports", "Greatest African footballer of all time?", ["Samuel Eto'o", "Didier Drogba", "George Weah", "Mohamed Salah"], photos=True)

# ---------------- Nigerian ----------------
tier(NAIJA, "food", "Tier the swallows", ["Pounded yam", "Eba", "Amala", "Fufu", "Semo", "Tuwo shinkafa", "Starch"])
ever(NAIJA, "life", "Have you ever said \"I'm on my way\" while still in bed?")
scale(NAIJA, "food", "How much pepper is the right amount?", "None please", "Make me cry")
ranked(NAIJA, "travel", "Rank these cities for Detty December", ["Lagos", "Abuja", "Port Harcourt", "Calabar", "Uyo"], photos=True)
take(NAIJA, "food", "Party jollof beats homemade jollof every single time.")
poll(NAIJA, "food", "Pick your Lagos traffic snack", ["Gala", "Plantain chips", "Groundnuts", "Chin chin", "Boiled corn"])
predict(NAIJA, "life", "Will the naira be stronger against the dollar on 31 January than on 1 January?", ["Stronger", "Weaker"],
        "2027-01-10T18:00:00Z", "2027-01-31")
yes_no(NAIJA, "fashion", "Should wedding guests have to buy the aso ebi?")
scale(NAIJA, "life", "How late can you turn up to a Nigerian party?", "Be on time", "Hours late")
poll(NAIJA, "movies", "Which Nollywood era wins?", ["Old Nollywood", "New Nollywood"])

# ---------------- Everything else ----------------
tier([], "gaming", "Tier these game series", [
    "GTA", "EA FC", "Call of Duty", "Minecraft", "Fortnite", "Mario Kart", "The Legend of Zelda", "God of War"])
scale([], "cars", "How ready are you for a fully electric car?", "Never", "Already there")
yes_no([], "technology", "Would you let AI answer your texts for a week?")
take([], "fashion", "Crocs count as real shoes.")
ranked([], "sports", "Rank the hardest sports", ["Boxing", "Swimming", "Gymnastics", "Rugby", "Tennis"], photos=True)
poll([], "trivia", "Which country has the most time zones?", ["Russia", "France", "United States", "United Kingdom"],
     correct_side="b", subject="Geography",
     fun_fact="France has 12, counting its overseas territories. Russia and the United States have 11 each.")
poll([], "gaming", "Where do you actually game?", ["Console", "PC", "Phone", "Handheld"])
ranked([], "cars", "Rank these for a road trip", ["Toyota Land Cruiser", "Range Rover", "Ford Mustang", "Mini Cooper"], photos=True)
yes_no([], "movies", "Is it ever okay to check your phone in the cinema?")
tier([], "technology", "Tier the apps you can't live without", [
    "WhatsApp", "Instagram", "TikTok", "YouTube", "Spotify", "Google Maps", "X", "Snapchat"])

if __name__ == "__main__":
    print(json.dumps(ROWS, ensure_ascii=False))
