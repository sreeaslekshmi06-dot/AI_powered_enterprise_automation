import re
from typing import Optional, Dict, Any

# Common casual greetings and conversational phrases (English, Tanglish, Tamil, Malayalam, Hindi)
CASUAL_PATTERNS = [
    # Greetings
    r"^(hi|hello|hey|hai|heyy|heya|hola|yo|howdy)\b",
    r"^hai\s+(pa|bro|buddy|friend|nanba|machan|dost)\b",
    r"^hi\s+(pa|bro|buddy|friend|nanba|machan|dost|there)\b",
    r"^hey\s+(bro|buddy|friend|there|nanba)\b",
    r"^(vanakkam|namaste|namaskaram|namaskar)\b",
    r"^(good\s+morning|good\s+afternoon|good\s+evening|good\s+day|good\s+night)\b",
    
    # "Can I talk", "can we chat", conversational readiness
    r"^can\s+(i|we|you)\s+(talk|chat|speak|converse)",
    r"^can\s+i\s+talk\s+(with|to)\s+you",
    r"^can\s+we\s+talk",
    r"^can\s+we\s+chat",
    r"^can\s+you\s+talk",
    r"^can\s+you\s+chat",
    r"^talk\s+(with|to)\s+me",
    r"^let(\')?s\s+(talk|chat)",
    r"^are\s+you\s+(there|here|online|listening|ready|available|real|alive|free)",
    r"^can\s+you\s+hear\s+me",
    r"^shall\s+we\s+(talk|chat)",
    r"^i\s+want\s+to\s+(talk|chat)",
    r"^can\s+i\s+ask(\s+you)?(\s+a\s+question|\s+something|\s+anything)?",
    r"^may\s+i\s+ask",
    r"^i\s+have\s+a\s+(question|doubt)",
    
    # Tanglish / Tamil conversational requests
    r"^(pesalama|pesalaama|pesalam|pesuvoma|pesa\s+mudiyuma)",
    r"^enna\s+(panra|panreenga|seireenga)",
    r"^epdi\s+iruk(k)?inga",
    r"^nalla\s+iruk(k)?inga",
    r"^saptingala|saaptingala",
    
    # Hindi conversational requests
    r"^(baat\s+karein|baat\s+kar\s+sakte\s+ho|kya\s+hum\s+baat\s+kar\s+sakte\s+hain)",
    r"^(kya\s+haal\s+hai|kaise\s+ho|kya\s+kar\s+rahe\s+ho)",
    
    # Malayalam conversational requests
    r"^(samsarikamo|samsarikkaamo|sugamaano|sugamano|entha\s+vishesham)",
    
    # Language capabilities
    r"^can\s+you\s+speak\s+(tamil|hindi|malayalam|english|telugu|spanish|french)",
    r"^(tamil|hindi|malayalam)\s+theriyuma",
    r"^(tamil|hindi|malayalam)\s+maloom\s+hai",
    
    # How are you
    r"^how\s+are\s+you",
    r"^how\s+r\s+u",
    r"^how\s+are\s+you\s+doing",
    r"^how\'?s\s+it\s+going",
    r"^how\s+is\s+your\s+day",
    r"^what\'?s\s+up",
    r"^whats\s+up",
    r"^wassup",
    r"^sup(\s+bro|\s+buddy)?$",
    
    # Identity & capability
    r"^who\s+are\s+you",
    r"^what\s+is\s+your\s+name",
    r"^what\s+can\s+you\s+do",
    r"^what\s+are\s+you\s+doing",
    r"^what\s+do\s+you\s+do",
    r"^help(\s+me|\s+me\s+bro)?$",
    r"^can\s+you\s+help\s+me",
    r"^tell\s+me\s+about\s+yourself",
    r"^who\s+made\s+you",
    r"^who\s+created\s+you",
    
    # Gratitude & pleasantries
    r"^(thank\s+you|thanks|thx|thankyou|thanks\s+a\s+lot|thank\s+you\s+so\s+much|thanks\s+bro|thanks\s+buddy)\b",
    r"^(nandri|dhanyavad|shukriya|thanks\s+pa)\b",
    r"^(great|awesome|super|nice|cool|perfect|excellent|fantastic|good\s+job|well\s+done|wow)\b",
    r"^(love\s+you|you\s+are\s+the\s+best|nice\s+work)\b",
    
    # Acknowledgment & closing
    r"^(ok|okay|k|alright|got\s+it|fine|sure|cool|noted|done|sounds\s+good|understood|cool\s+bro|sure\s+thing)\b",
    r"^(yes|yeah|yep|no|nope|bye|goodbye|see\s+you|cya|take\s+care|good\s+night)\b",
]

# Words that indicate a real business data question rather than pure chitchat
DATA_KEYWORDS = [
    "sale", "sales", "revenue", "product", "products", "item", "items", "stock", "inventory",
    "customer", "customers", "client", "clients", "order", "orders", "region", "regions",
    "north", "south", "east", "west", "month", "monthly", "trend", "price", "prices",
    "cost", "expensive", "cheapest", "category", "electronics", "furniture", "apparel", "kitchenware",
    "highest", "lowest", "best", "worst", "top", "bottom", "most", "least", "count", "sum", "average",
    "total", "compare", "restock", "reorder", "show", "list", "give", "find", "display", "fetch",
    "விற்பனை", "தயாரிப்பு", "இருப்பு", "வருவாய்", "பிராந்தியம்", "விൽപ്പന", "உபഭോക്താക്കൾ", "ഉൽപ്പന്നം", "बिक्री", "उत्पाद"
]

def is_casual_conversation(query_text: str) -> bool:
    """
    Determines if the query is a casual conversation, greeting, conversational question,
    or gratitude message that should NOT trigger a SQL query or return random database records.
    """
    clean = query_text.strip().lower()
    clean_no_punct = re.sub(r'[^\w\s]', '', clean).strip()

    if not clean_no_punct:
        return True

    words = clean_no_punct.split()
    data_word_count = sum(1 for w in words if w in DATA_KEYWORDS)

    # If data keywords exist, check if it's actually asking for data (not just "can i talk about sales")
    if data_word_count == 0:
        # Check against all casual conversation patterns
        for pat in CASUAL_PATTERNS:
            if re.search(pat, clean_no_punct) or re.search(pat, clean):
                return True
        
        # If user typed short conversational sentence (under 6 words) with no data keywords, treat as chat
        if len(words) <= 5 and any(w in ["can", "i", "we", "you", "talk", "chat", "speak", "hi", "hello", "hey", "how", "what", "who", "why", "are", "is", "tell", "help", "thanks", "ok", "yes", "no"] for w in words):
            return True

    # Exact match for common greetings/casual questions
    friendly_exact = [
        "hi", "hello", "hey", "hai", "hai pa", "hi pa", "hi bro", "hello bro", "hey bro", "hey friend",
        "hello buddy", "how are you", "how r u", "how are you bro", "how are you doing", "thanks", "thank you",
        "thanks bro", "thank you so much", "ok", "okay", "alright", "what can you do", "who are you",
        "help", "help me", "super", "awesome", "good morning", "good afternoon", "good evening",
        "vanakkam", "namaste", "machan", "nanba", "dost", "kya haal hai", "whats up", "what's up", "sup",
        "can i talk", "can we talk", "can i chat", "can we chat", "talk to me", "talk with me", "are you there",
        "can i ask a question", "can i ask", "i want to talk", "pesalama", "pesalaama"
    ]
    if clean_no_punct in friendly_exact:
        return True

    return False


def get_casual_response(query_text: str, user_name: str = "friend") -> str:
    """
    Returns a friendly, intelligent ChatGPT-style conversational response.
    """
    clean = query_text.strip().lower()
    clean_no_punct = re.sub(r'[^\w\s]', '', clean).strip()

    # 1. "Can I talk", "can we talk", "can we chat"
    if any(p in clean_no_punct for p in ["can i talk", "can we talk", "can you talk", "can i chat", "can we chat", "talk to me", "talk with me", "let's talk", "lets talk", "pesalama", "pesalaama", "baat kar"]):
        return (
            "Yes, absolutely! 😊 I'm always here to talk with you!\n\n"
            "You can chat with me friendly, ask questions in English, Tamil, Tanglish, Hindi, or Malayalam, "
            "or explore your live business data (like top sales, low stock alerts, revenue by region, and customer stats).\n\n"
            "What's on your mind today?"
        )

    # 2. Hai pa / Tamil Tanglish greeting
    if "hai pa" in clean_no_punct or "hi pa" in clean_no_punct or "vanakkam" in clean_no_punct or "nanba" in clean_no_punct or "machan" in clean_no_punct:
        return "Hai pa! 😊 Romba sandhosham. Enna data venum? Sales, products, regions, stock — edhu venumnaalum friendly-a kelu, naan eduthu tharen!"

    # 3. Language capability (Tamil, Hindi, Malayalam)
    if "speak" in clean_no_punct or "theriyuma" in clean_no_punct or "maloom" in clean_no_punct:
        if "tamil" in clean_no_punct:
            return "Kandippa! தமிழ்லயும் Tanglish-லயும் பேசலாம். உங்களோட sales மற்றும் business data பத்தி எதை வேணாலும் கேளுங்க! 😊"
        if "hindi" in clean_no_punct:
            return "हाँ बिल्कुल! मैं हिंदी में भी बात कर सकता हूँ। आप अपने बिज़नेस और सेल्स डेटा के बारे में कुछ भी पूछ सकते हैं! 😊"
        if "malayalam" in clean_no_punct:
            return "തീർച്ചയായും! എനിക്ക് മലയാളം മനസ്സിലാകും. നിങ്ങളുടെ ബിസിനസ്സ്, സെയിൽസ് ഡാറ്റ എന്നിവയെക്കുറിച്ച് എന്തും ചോദിക്കാം! 😊"
        return "Yes! I support English, Tamil, Malayalam, Hindi, and Tanglish. Feel free to ask in whatever language you're comfortable with! 😊"

    # 4. Bro / Buddy friendly greetings
    if "bro" in clean_no_punct or "buddy" in clean_no_punct or "friend" in clean_no_punct or "dost" in clean_no_punct:
        if "how" in clean_no_punct:
            return "Hey bro! 😄 I'm doing fantastic, thanks for asking! Ready to dive into your sales numbers, products, or revenue reports whenever you are. What's on your mind today?"
        return "Hey there, friend! 👋 Great to chat with you! How can I help you explore your business data today?"

    # 5. "Are you there" / "Are you real"
    if "are you there" in clean_no_punct or "are you online" in clean_no_punct or "can you hear" in clean_no_punct:
        return "Yes, I'm right here and fully ready! 😄 What would you like to explore or talk about?"

    # 6. "Can I ask a question" / "I have a doubt"
    if "can i ask" in clean_no_punct or "have a doubt" in clean_no_punct or "have a question" in clean_no_punct:
        return "Go right ahead! 😊 Ask me anything — whether it's a general question or about your sales, products, stock, or revenue."

    # 7. How are you / What's up
    if any(re.search(pat, clean_no_punct) for pat in [r"^how\s+are\s+you", r"^how\s+r\s+u", r"^what\'?s\s+up", r"^wassup"]):
        return "I'm doing awesome! 😄 Thank you for asking. I'm right here and ready to help you analyze your sales, find top products, check warehouse stock, or view regional trends. What would you like to check out?"

    # 8. Who are you / What can you do / Help
    if any(re.search(pat, clean_no_punct) for pat in [r"^who\s+are\s+you", r"^what\s+can\s+you\s+do", r"^what\s+are\s+you\s+doing", r"^help"]):
        return (
            "Hey! I'm **InquireAI**, your personal AI business and sales assistant. 🚀\n\n"
            "Think of me as your friendly data co-pilot. You can talk to me just like a colleague in plain English, Tamil, Hindi, Malayalam, or Tanglish!\n\n"
            "Here are some cool things you can ask me:\n"
            "• *\"Which product has the highest sales?\"*\n"
            "• *\"Which product has the lowest sales?\"*\n"
            "• *\"Show sales by region\"*\n"
            "• *\"Which products need restocking?\"*\n"
            "• *\"Show top 5 selling products\"*\n\n"
            "Just ask in your own words, and I'll fetch the real live Firestore data, draw charts, and give you key business insights!"
        )

    # 9. Gratitude / Thanks
    if any(w in clean_no_punct for w in ["thank", "thanks", "thx", "nandri", "dhanyavad", "shukriya"]):
        return "You're very welcome! 😊 Always happy to help. Let me know anytime if you need more insights or numbers!"

    # 10. Acknowledgment / Okay / Cool / Yes
    if any(clean_no_punct == w or clean_no_punct.startswith(w + " ") for w in ["ok", "okay", "alright", "got it", "fine", "sure", "cool", "super", "awesome", "yes", "yeah"]):
        return "Awesome! 👍 Whenever you're ready to check some sales data, just type or speak your question."

    # 11. Good morning / afternoon / evening
    if "morning" in clean_no_punct:
        return "Good morning! ☀️ Hope you have a productive day ahead. What sales numbers shall we look at today?"
    if "afternoon" in clean_no_punct:
        return "Good afternoon! 🌤️ Ready to help you review today's sales and business performance."
    if "evening" in clean_no_punct:
        return "Good evening! 🌙 Let's wrap up today's numbers or check how our products are performing."

    # 12. General Greetings (Hi, Hello, Hey)
    return "Hey! 👋 I'm InquireAI, your business data assistant. How can I help you today?"

