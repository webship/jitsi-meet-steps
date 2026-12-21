import type { LaunchOptions, BrowserContextOptions } from 'playwright';

type BrowserName = 'chromium' | 'firefox' | 'webkit';

const browser = (process.env.BROWSER || 'chromium') as BrowserName;

// No --disable-web-security: a browser started with it turns off the same-origin policy a visitor's browser has, so a
// suite would not run as a visitor does (webship-js's own config dropped it; Wekan's sign-in failed with it).
const chromiumArgs: string[] = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-setuid-sandbox',
  '--ignore-certificate-errors',
  '--disable-extensions',
  '--incognito',
  '--disable-infobars',
  // A meeting asks for a camera and a microphone: the browser's own fake devices answer (a test pattern and a tone),
  // and the permission prompt is granted, as a person grants it once.
  '--use-fake-device-for-media-stream',
  '--use-fake-ui-for-media-stream',
  '--autoplay-policy=no-user-gesture-required',
];

interface PlaywrightConfig {
  browser: BrowserName;
  launchOptions: LaunchOptions;
  contextOptions: BrowserContextOptions;
}

const config: PlaywrightConfig = {
  browser,
  launchOptions: {
    headless: process.env.HEADLESS !== 'false',
    // SLOW_MO: milliseconds between browser actions. The steps wait on the page, not on the clock, so 0 works; 800 is comfortable to watch a headed run.
    slowMo: parseInt(process.env.SLOW_MO || (process.env.HEADLESS === 'false' ? '800' : '0'), 10),
    args: browser === 'chromium' ? chromiumArgs : [],
  },
  contextOptions: {
    // Wide enough for the meeting to show its toolbar whole and a side pane (chat, participants) beside the video.
    viewport: { width: 1600, height: 1000 },
    ignoreHTTPSErrors: true,
    // The camera and the microphone are allowed for the site, as a person allows them once.
    permissions: browser === 'chromium' ? ['camera', 'microphone'] : [],
  },
};

export = config;
