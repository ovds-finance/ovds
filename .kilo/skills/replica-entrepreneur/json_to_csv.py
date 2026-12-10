import csv
import json

with open(r'C:\xampp\htdocs\ovds\.kilo\skills\replica-entrepreneur\reviews.json', 'r', encoding='utf-8') as f:
    reviews = json.load(f)

with open(r'C:\xampp\htdocs\ovds\replica\reviews.csv', 'w', newline='', encoding='utf-8') as f:
    writer = csv.writer(f)
    writer.writerow(['source', 'url', 'date', 'rating', 'text'])
    for r in reviews:
        writer.writerow([r['source'], r['url'], r['date'], r['rating'], r['text']])

print('Done writing', len(reviews), 'reviews')