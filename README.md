# subarnadahal007.com.np

The source of my personal website: my research projects with their papers, demos you can try in the browser, and the apps I have built.

**Live site:** [subarnadahal007.com.np](https://subarnadahal007.com.np/)

## What is on it

| Part | Contents |
|---|---|
| Research | Medical AI, Nepali language and satellite-image projects, each with its paper and code |
| [DermAssist](https://subarnadahal007.com.np/projects/dermassist/) | Skin lesion classifier that runs in the browser |
| [Text in the frame](https://subarnadahal007.com.np/projects/text-in-frame/) | See how text written beside a skin lesion changes a model's diagnosis |
| [Nepali voice triage](https://subarnadahal007.com.np/projects/nepali-voice-triage/) | Describe a health problem in Nepali and see how urgent it is |
| [Junior](https://subarnadahal007.com.np/projects/junior/) | Chat with a small Nepali language model I trained from scratch; it runs in your browser |
| [All in One Hotel](https://subarnadahal007.com.np/projects/hotel/) | Hotel booking front end ([code](https://github.com/subarna007/hotelwebsite)) |
| [Wordlab](https://subarnadahal007.com.np/wordlab/) | Five-letter word game with an information-theory AI ([code](https://github.com/subarna007/wordlab)) |

The health demos are research prototypes, not medical advice.

## How it is built

Plain HTML, CSS and JavaScript, with no framework and no build step. It is hosted on GitHub Pages.

| Path | Contents |
|---|---|
| `index.html`, `style.css` | The main page and its styles |
| `site.js`, `theme.js` | Page behaviour and the light/dark switch |
| `projects/`, `wordlab/` | The demos and apps |
| `papers/` | PDF write-ups, each with an abstract page tagged for Google Scholar |
| `img/`, `fonts/` | Figures, screenshots and fonts |

To run it locally: `python -m http.server`, then open http://localhost:8000.
