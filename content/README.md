# Adding photos and news

Everything here goes on the website automatically. Upload on GitHub (Add file › Upload files),
commit, and the site updates in about two minutes. Photos are resized and their location data removed for you.

## Photos

Photos rotate: each place on the site that shows a photo picks one from a folder, and a different one on each visit.
To freshen the site, add photos to these folders, or swap old ones out.

| Folder | Where it shows |
|---|---|
| `content/photos/home` | The big photo on the home page |
| `content/photos/jerk` | The jerk card on the lifters page |
| `content/photos/snatch` | The snatch card on the lifters page |
| `content/photos/long-cycle` | The long cycle card on the lifters page |
| `content/photos/hosts` | The hosts page |

- Upload JPGs straight from the camera or phone. Any size is fine; they're resized and location data is removed.
- Landscape photos work best everywhere. The home page crops to a 4 × 3 box.
- `content/photos/credit.txt` is the photo credit shown on the home page. Update it if you add someone else's photos.
- **Taking a photo down:** delete the file. Do this straight away if anyone asks.

Only use photos where the photographer has agreed and nobody has asked to be left out (entrants can opt out of photos
when they enter; the Contacts tab in each host's sheet shows who). For under-18s, check with a parent first.

A new folder can go on any page with `{{photos:folder-name}}`, or a single photo with `{{photos:folder-name/file.jpg}}`.

## News

Add a file to `content/news` named with the date and a few words, e.g. `2027-03-20-winchester-results.md`:

```
---
title: Winchester results are in
photo: home/Podium.jpg
---
What a day! 48 lifters from 9 clubs...

You can use **bold**, [links](results.html) and lists, as in an email.
```

The `photo:` line is optional: it's a folder and file name from `content/photos`. The latest two posts show on the home page; all of them on the News page.
