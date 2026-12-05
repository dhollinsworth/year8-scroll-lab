# Scroll Lab · Year 8 Computer Science

A static revision site with 18 short video cards covering networks, the web and data, network topologies, and Caesar ciphers. Students can scroll or swipe between concepts, read a key idea, answer a quick check, and save clips to revisit.

Works in a modern browser on tablets, mobile phones and Chromebooks. Internet is required for videos. The videos are embedded from the credited educational creators; each card also links to its original video and source page.

## Publish with GitHub Pages

This directory is ready to be the root of a GitHub repository. It requires no package installation or build command.

1. Commit the contents of this directory to the repository, keeping `index.html` at the root.
2. Configure GitHub Pages to publish the chosen branch from its root directory (`/`).
3. Open the Pages URL supplied by GitHub after publishing completes.

The empty `.nojekyll` file tells GitHub Pages to serve these files directly. All local scripts, styles and images use relative paths, so the site can be hosted beneath a repository path such as `https://USERNAME.github.io/REPOSITORY/`.

## Files

| File or folder | Purpose |
| --- | --- |
| `index.html` | Page structure, dialogs and resource links |
| `style.css` | Responsive layout and accessibility styling |
| `data.js` | The 18 video cards, explanations and quick checks |
| `app.js` | Feed navigation, video playback, filters, saved clips and progress |
| `assets/` | Concept diagrams and icons |
| `.nojekyll` | Direct static-file publishing on GitHub Pages |

## Classroom use

Students can scroll, swipe, or use Previous and Next. Browse opens a list of all clips and access to Resources and help. Resources links to the separate 50-mark practice paper and the visual worked guide as native Google Docs.

Use your school Google account to open the documents. Document access is managed separately through Google Classroom; the public website does not include copies of the documents.

Each video card shows its selected segment or identifies a whole short video. If embedded playback is unavailable, Open video provides a link to the creator's YouTube video. The external link starts at the selected time; students should pause at the end time shown on the card.

Correct quick checks and saved clips are stored in the current browser on the current device. They are not a shared classroom markbook and do not synchronise between devices. The help dialog includes a reset control.

## Local preview

Serve this directory with a local static web server. For example, with Python installed:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000/` in a browser. Video playback still requires an internet connection.

## Credits and media

Video titles, creators and primary source links are stored with each card in `data.js` and displayed in the site. The videos remain hosted by their creators; the repository does not contain downloaded copies of them. Concept diagrams are included in `assets/`; companion documents open through their Google Docs links.
