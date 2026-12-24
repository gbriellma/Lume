import { chromium } from 'playwright'
export const testURL = new URL(process.env.LUME_TEST_URL || 'http://127.0.0.1:4377').origin
export const launchBrowser = () => chromium.launch({ executablePath: process.env.LUME_TEST_BROWSER })
