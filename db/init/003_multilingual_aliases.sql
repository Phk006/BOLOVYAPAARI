UPDATE products
SET aliases = aliases || CASE id
  WHEN 'milk' THEN '["ಹಾಲು", "दूध", "பால்", "పాలు", "പാൽ"]'::jsonb
  WHEN 'bread' THEN '["ಬ್ರೆಡ್", "ब्रेड", "ரொட்டி", "బ్రెడ్", "ബ്രെഡ്"]'::jsonb
  WHEN 'rice' THEN '["ಅಕ್ಕಿ", "चावल", "அரிசி", "బియ్యం", "അരി"]'::jsonb
  WHEN 'atta' THEN '["ಗೋಧಿ ಹಿಟ್ಟು", "आटा", "கோதுமை மாவு", "గోధుమ పిండి", "ഗോതമ്പ് പൊടി"]'::jsonb
  WHEN 'sugar' THEN '["ಸಕ್ಕರೆ", "चीनी", "சர்க்கரை", "చక్కెర", "പഞ്ചസാര"]'::jsonb
  WHEN 'oil' THEN '["ಎಣ್ಣೆ", "तेल", "எண்ணெய்", "నూనె", "എണ്ണ"]'::jsonb
  WHEN 'eggs' THEN '["ಮೊಟ್ಟೆ", "अंडे", "முட்டை", "గుడ్లు", "മുട്ട"]'::jsonb
  WHEN 'biscuits' THEN '["ಬಿಸ್ಕತ್ತು", "बिस्कुट", "பிஸ்கட்", "బిస్కెట్లు", "ബിസ്കറ്റ്"]'::jsonb
  WHEN 'tea' THEN '["ಚಹಾ", "चाय", "தேநீர்", "టీ", "ചായ"]'::jsonb
  WHEN 'coffee' THEN '["ಕಾಫಿ", "कॉफी", "காபி", "కాఫీ", "കാപ്പി"]'::jsonb
  ELSE '[]'::jsonb
END
WHERE id IN ('milk', 'bread', 'rice', 'atta', 'sugar', 'oil', 'eggs', 'biscuits', 'tea', 'coffee');
