/**
 * Hindi.
 *
 * Keyed by the English source sentence. Anything missing falls through to
 * English, which is why this file can grow without a release being blocked on
 * it being complete.
 *
 * Two conventions worth knowing before adding to it:
 *
 * Domain nouns keep the word a farmer or a transporter actually says in a
 * Maharashtra mandi rather than a literal translation. "Mandi" stays मंडी, not
 * बाज़ार. "Lot" is लॉट. "Quintal" and "kg" stay as they are. Translating these
 * into formal Hindi would produce a page nobody at an APMC would use.
 *
 * Money and weights are not translated at all - they are formatted by Intl and
 * arrive as numerals, and Devanagari digits are not what a rate board uses.
 */
export const HI: Record<string, string> = {
  // ------------------------------------------------------------ navigation
  Dashboard: 'डैशबोर्ड',
  'My Lots': 'मेरे लॉट',
  'Send to Market': 'मंडी भेजें',
  Equipment: 'उपकरण',
  Requests: 'अनुरोध',
  'My Lanes': 'मेरे रूट',
  Trips: 'ट्रिप',
  'My Machines': 'मेरी मशीनें',
  Platform: 'प्लेटफ़ॉर्म',
  'Switch account': 'खाता बदलें',
  'Demo clock': 'डेमो घड़ी',
  '+1 day': '+1 दिन',
  Reset: 'रीसेट',
  Farmer: 'किसान',
  Transporter: 'ट्रांसपोर्टर',
  'Equipment owner': 'उपकरण मालिक',
  Administrator: 'प्रशासक',

  // ---------------------------------------------------------------- common
  'Sign in': 'साइन इन',
  'Get started': 'शुरू करें',
  'Open menu': 'मेन्यू खोलें',
  'Close menu': 'मेन्यू बंद करें',
  Cancel: 'रद्द करें',
  Withdraw: 'वापस लें',
  Accept: 'स्वीकार करें',
  Pause: 'रोकें',
  Resume: 'फिर चालू करें',
  Active: 'चालू',
  Paused: 'रुका हुआ',
  Pool: 'साझा',
  Dedicated: 'पूरा वाहन',
  'Low risk': 'कम जोखिम',
  'Medium risk': 'मध्यम जोखिम',
  'High risk': 'अधिक जोखिम',
  'you keep': 'आपको बचता है',
  'Sale value': 'बिक्री मूल्य',
  Transport: 'ढुलाई',
  Spoilage: 'खराबी',
  'Show the working': 'गणना दिखाएँ',
  'Hide the working': 'गणना छिपाएँ',
  Adding: 'जोड़ा जा रहा है',
  'Saving…': 'सहेजा जा रहा है…',
  'Working…': 'हो रहा है…',
  'Sending…': 'भेजा जा रहा है…',
  'Accepting…': 'स्वीकार किया जा रहा है…',

  // ----------------------------------------------------------- accounts
  'Create the first account': 'पहला खाता बनाएँ',
  'New account': 'नया खाता',
  'Who is using the app?': 'ऐप कौन चला रहा है?',
  'Creating…': 'बनाया जा रहा है…',
  Registration: 'पंजीकरण नंबर',
  'I am a...': 'मैं हूँ...',
  Name: 'नाम',
  'Your name': 'आपका नाम',
  'Phone number': 'फ़ोन नंबर',
  Village: 'गाँव',
  'Create account and continue': 'खाता बनाएँ और आगे बढ़ें',
  'Used only to tell accounts apart on this device':
    'सिर्फ़ इस डिवाइस पर खाते अलग पहचानने के लिए',
  'Where your lots are picked up from': 'आपके लॉट यहाँ से उठाए जाएँगे',
  'No password — there is no server to authenticate against':
    'कोई पासवर्ड नहीं — प्रमाणीकरण के लिए कोई सर्वर ही नहीं है',
  'Nothing exists yet — no farmers, no lots, no trucks. Register, add what is real, and the platform fills up from there.':
    'अभी कुछ नहीं है — न किसान, न लॉट, न ट्रक। खाता बनाइए, जो असली है वह जोड़िए, और प्लेटफ़ॉर्म वहीं से भरता जाएगा।',
  'Add lots, compare mandis, book or share transport':
    'लॉट जोड़ें, मंडियाँ तुलना करें, ढुलाई बुक करें या साझा करें',
  'Declare your lanes and run trips': 'अपने रूट बताएँ और ट्रिप चलाएँ',
  'List machinery and see nearby demand': 'मशीनें सूचीबद्ध करें और आसपास की माँग देखें',
  'Watch activity across the district': 'पूरे ज़िले की गतिविधि देखें',

  // --------------------------------------------------------------- my lots
  'My lots': 'मेरे लॉट',
  'Everything you have to move. A lot is one crop, one quantity, one pickup.':
    'जो कुछ आपको भेजना है। एक लॉट यानी एक फ़सल, एक मात्रा, एक पिकअप जगह।',
  'Add a lot': 'लॉट जोड़ें',
  'Add lot': 'लॉट जोड़ें',
  'Add your first lot': 'अपना पहला लॉट जोड़ें',
  'No lots yet': 'अभी कोई लॉट नहीं',
  'What you have, how much, and where it is.': 'आपके पास क्या है, कितना है, और कहाँ है।',
  Crop: 'फ़सल',
  'Quantity (kg)': 'मात्रा (किग्रा)',
  'Harvest date': 'कटाई की तारीख़',
  'Pickup village': 'पिकअप गाँव',
  'Selectable for now; a dropped pin comes later.':
    'फ़िलहाल सूची से चुनें; नक़्शे पर पिन बाद में आएगा।',
  'Send to market': 'मंडी भेजें',
  'Not sent yet': 'अभी भेजा नहीं',
  'Waiting for a transporter': 'ट्रांसपोर्टर की प्रतीक्षा',
  'Transporter assigned': 'ट्रांसपोर्टर तय हो गया',
  'On its way': 'रास्ते में',
  Delivered: 'पहुँच गया',
  'Lot added': 'लॉट जोड़ा गया',
  'Lot removed': 'लॉट हटाया गया',
  'Request withdrawn': 'अनुरोध वापस लिया गया',
  'This price is fixed. Transporters accept it or leave it — there is no haggling.':
    'यह क़ीमत तय है। ट्रांसपोर्टर इसे स्वीकार करता है या छोड़ देता है — मोल-भाव नहीं होता।',
  'Add what you have harvested or are about to. Kisanly works out where it is worth the most once it knows the crop, the weight and where it is.':
    'जो काट लिया है या काटने वाले हैं, वह जोड़िए। फ़सल, वज़न और जगह पता चलते ही Kisanly बता देगा कि सबसे ज़्यादा दाम कहाँ मिलेगा।',

  // -------------------------------------------------------- send to market
  'Best price minus what it costs to get there, and what the wait costs your crop.':
    'सबसे अच्छा दाम, उसमें से वहाँ तक पहुँचने का ख़र्च और इंतज़ार में फ़सल को होने वाला नुक़सान घटाकर।',
  'Which lot': 'कौन सा लॉट',
  'How long you will wait for a shared vehicle': 'साझा वाहन के लिए कितने दिन रुकेंगे',
  'How you want it moved': 'आप इसे कैसे भेजना चाहते हैं',
  'Compared on what you keep, not on what the vehicle costs.':
    'तुलना इस पर कि आपको कितना बचता है, न कि वाहन का किराया कितना है।',
  'Nets you more': 'ज़्यादा बचत',
  'Markets ranked by what you keep': 'मंडियाँ — आपको कितना बचता है, उस क्रम में',
  'Best for you': 'आपके लिए सबसे अच्छा',
  'No lot ready to send': 'भेजने लायक़ कोई लॉट नहीं',
  'No mandi is trading this crop today': 'आज कोई मंडी यह फ़सल नहीं ख़रीद रही',
  'Your lot alone, leaving as soon as a transporter takes it.':
    'सिर्फ़ आपका लॉट, ट्रांसपोर्टर लेते ही रवाना।',
  'You pay for the whole vehicle whether you fill it or not.':
    'वाहन भरे या न भरे, पूरा किराया आपका।',
  'A pickup charge plus your weight over your distance — nobody else’s.':
    'एक पिकअप शुल्क, और उसके ऊपर आपके वज़न और आपकी दूरी का हिसाब — किसी और का नहीं।',
  'No transporter runs a lane here yet.': 'यहाँ अभी कोई ट्रांसपोर्टर रूट नहीं चलाता।',
  'No transporter runs a lane to any of these yet. You can still publish — the request waits until one does, and an unserved route with requests behind it is exactly what pulls a transporter in.':
    'इनमें से किसी भी मंडी तक अभी कोई ट्रांसपोर्टर रूट नहीं चलाता। फिर भी आप भेज सकते हैं — अनुरोध तब तक रुका रहेगा, और जिस रूट पर अनुरोध जमा हों वही ट्रांसपोर्टर को खींचता है।',

  // ----------------------------------------------------------------- lanes
  'My lanes': 'मेरे रूट',
  'Where you start, where you run to, and how far you will go to collect.':
    'आप कहाँ से चलते हैं, कहाँ तक जाते हैं, और माल उठाने कितनी दूर तक जाएँगे।',
  'Add a lane': 'रूट जोड़ें',
  'Add lane': 'रूट जोड़ें',
  'Add your first lane': 'अपना पहला रूट जोड़ें',
  'No lanes yet': 'अभी कोई रूट नहीं',
  'Requests reach you through this.': 'अनुरोध आप तक इसी के ज़रिए पहुँचते हैं।',
  Vehicle: 'वाहन',
  Base: 'शुरुआत की जगह',
  'Destination mandi': 'गंतव्य मंडी',
  'How far you will collect from': 'कितनी दूर तक माल उठाएँगे',
  'Lane removed': 'रूट हटाया गया',
  'Where you start from. Selectable for now; a pin comes later.':
    'आप कहाँ से चलते हैं। फ़िलहाल सूची से चुनें; पिन बाद में।',

  // -------------------------------------------------------------- requests
  'Farmers heading your way. The price is fixed — you decide whether the load is worth it.':
    'आपके रास्ते के किसान। क़ीमत तय है — माल लेना है या नहीं, यह आप तय करें।',
  'Alert me': 'मुझे सूचित करें',
  'the farmer pays': 'किसान देगा',
  'Your trip if you accept': 'स्वीकार करने पर आपकी ट्रिप',
  Earns: 'कमाई',
  'Costs to run': 'चलाने का ख़र्च',
  Costs: 'ख़र्च',
  Margin: 'मुनाफ़ा',
  'No active lanes': 'कोई चालू रूट नहीं',
  'Nothing waiting': 'अभी कुछ नहीं',
  'Set up a lane': 'रूट बनाएँ',
  'Review lanes': 'रूट देखें',
  'Nothing here pays on your vehicle': 'यहाँ कुछ भी आपके वाहन के ख़र्च से ऊपर नहीं',

  // ----------------------------------------------------------------- trips
  'Your vehicles, what is on them, and what each run earns.':
    'आपके वाहन, उन पर क्या लदा है, और हर ट्रिप से कितनी कमाई।',
  'Where your lots are, and what you agreed to pay.':
    'आपके लॉट कहाँ हैं, और आपने कितना देना तय किया।',
  'No trips yet': 'अभी कोई ट्रिप नहीं',
  Loading: 'लदान जारी',
  Collecting: 'माल उठाया जा रहा है',
  'On the road': 'रास्ते में',
  'Send it off now': 'अभी रवाना करें',
  'All lots collected': 'सारे लॉट उठा लिए',
  'Mark delivered': 'पहुँचा हुआ दर्ज करें',
  'What did you actually get? (optional)': 'असल में कितना मिला? (वैकल्पिक)',
  'Price per kg': 'प्रति किग्रा दाम',
  'Weight accepted (kg)': 'स्वीकृत वज़न (किग्रा)',
  'Record it': 'दर्ज करें',

  // ---------------------------------------------------------------- alerts
  'Open requests': 'अनुरोध खोलें',
  'See the trip': 'ट्रिप देखें',
  'A transporter took your lot': 'एक ट्रांसपोर्टर ने आपका लॉट ले लिया',
  Dismiss: 'हटाएँ',
  'Mute the alert sound': 'सूचना की आवाज़ बंद करें',
  'Unmute the alert sound': 'सूचना की आवाज़ चालू करें',

  // ------------------------------------------------------------- dashboard
  'Good day, {name}': 'नमस्ते, {name}',
  'Everything is sent': 'सब कुछ भेजा जा चुका है',
  'Nothing is waiting to be sent to market.': 'मंडी भेजने के लिए कुछ बाक़ी नहीं है।',
  'Kisanly works out where a lot is worth the most once it knows the crop, the weight and where it is.':
    'फ़सल, वज़न और जगह पता चलते ही Kisanly बता देता है कि लॉट का सबसे ज़्यादा दाम कहाँ मिलेगा।',
  'Lots not sent': 'बिना भेजे लॉट',
  'On the move': 'रास्ते में',
  'Active lanes': 'चालू रूट',
  'Requests waiting': 'प्रतीक्षारत अनुरोध',
  'Vehicles loading': 'लद रहे वाहन',
  Compare: 'तुलना करें',
  'See requests': 'अनुरोध देखें',
  'Machines listed': 'सूचीबद्ध मशीनें',

  // --------------------------------------------------------------- landing
  'The board price is not': 'बोर्ड पर लिखा दाम वह नहीं जो',
  'what you keep': 'आपको बचता है',
  'Start as a farmer': 'किसान के रूप में शुरू करें',
  'See how it works': 'यह कैसे काम करता है',
  'Running on': 'आधार',
  'Highest onion price today': 'आज प्याज़ का सबसे ऊँचा दाम',
  'Lowest, same district': 'उसी ज़िले में सबसे कम',
  'On a 650 kg load': '650 किग्रा माल पर',
  'What the engine does': 'यह इंजन क्या करता है',
  'Arithmetic you can open, not a score you have to trust.':
    'ऐसा हिसाब जिसे आप खोलकर देख सकें, न कि कोई अंक जिस पर भरोसा करना पड़े।',
  'One vehicle, several farms, one market.': 'एक वाहन, कई खेत, एक मंडी।',
  'Built on real data': 'असली आँकड़ों पर बना',
  'Nothing here is a round number somebody liked.':
    'यहाँ कोई भी आँकड़ा किसी की पसंद का गोल-मटोल नंबर नहीं है।',
  'The platform': 'प्लेटफ़ॉर्म',
  'Two sides of the same trade, one product.': 'एक ही सौदे के दो पक्ष, एक ही उत्पाद।',
  'Everything in the box': 'सब कुछ जो इसमें है',
  'The whole surface area.': 'पूरा दायरा।',
  'Why it has to be honest': 'यह ईमानदार क्यों होना चाहिए',
  'A recommendation you cannot check is only an opinion.':
    'जिस सिफ़ारिश को आप जाँच न सकें, वह सिर्फ़ एक राय है।',
  'Open the platform': 'प्लेटफ़ॉर्म खोलें',
  'Know what you keep before you load the truck.':
    'ट्रक लदवाने से पहले जान लीजिए कि आपको कितना बचेगा।',
  'Connect. Share the vehicle. Move the crop. Keep more of what it is worth.':
    'जुड़िए। वाहन साझा कीजिए। फ़सल भेजिए। उसके दाम का ज़्यादा हिस्सा अपने पास रखिए।',
  'How it works': 'यह कैसे काम करता है',
  Numbers: 'आँकड़े',
  Product: 'उत्पाद',
  Transporters: 'ट्रांसपोर्टर',
  Data: 'आँकड़े',

  'Leaves by {date}': '{date} तक रवाना',
  Open: 'खोलें',

  // ---------------------------------------------------------- confirmations
  'Vehicle added': 'वाहन जोड़ा गया',
  'Lane added. Matching requests will appear in Requests.':
    'रूट जोड़ा गया। मेल खाते अनुरोध "अनुरोध" में दिखेंगे।',
  'Where this lot earns you the most, after transport and spoilage.':
    'ढुलाई और खराबी घटाने के बाद इस लॉट का सबसे ज़्यादा दाम कहाँ मिलेगा।',
  'Thanks — that is what checks the recommendation against reality.':
    'धन्यवाद — यही वह चीज़ है जो सिफ़ारिश को हक़ीक़त से जाँचती है।',
  'Posted — owners nearby will see the demand':
    'दर्ज हुआ — आसपास के मालिक यह माँग देखेंगे',
  'Choose which machine you need first': 'पहले चुनिए कि कौन सी मशीन चाहिए',

  // ----------------------------------------------------------- preferences
  Appearance: 'रूप',
  Light: 'उजला',
  Dark: 'गहरा',
  System: 'सिस्टम',
  Language: 'भाषा',
  'Switch to dark mode': 'गहरे रूप में बदलें',
  'Switch to light mode': 'उजले रूप में बदलें',
  'Switch to Hindi': 'हिन्दी में बदलें',
  'Switch to English': 'अंग्रेज़ी में बदलें',
}
