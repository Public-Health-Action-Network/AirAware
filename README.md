# AirAware — PHAN Environmental Widget

**AirAware** is a lightweight web widget that displays real-time **Air Quality** (AQI) and **wastewater-based disease surveillance** (COVID-19, Influenza A, RSV) data based on the user’s location. It integrates APIs like FINDIP (IP geolocation), WAQI (Air Quality Index), and CDC wastewater data to provide a seamless environmental indicator panel.

---

##  Table of Contents
- [Features](#features)
- [Installation](#installation)
- [Configuration](#configuration)
  - [API Keys](#api-keys)
  - [Endpoints & Custom Data Sources](#endpoints--custom-data-sources)
- [Usage](#usage)
- [Customization](#customization)
  - [Sizing & Styling](#sizing--styling)
  - [Scope Control](#scope-control)
- [Localization & Fallbacks](#localization--fallbacks)
- [Contribution & Attribution](#contribution--attribution)

---

##  Features
- **Popup widget** anchored to the page, shows AQI and wastewater metrics.
- **Full-page view** option with dropdown controls for state and site.
- **Session caching** (4 hours) to reduce redundant API calls.
- Automatically **hides widget** for users outside the U.S./North America.
- Fully **customizable**—swap API endpoints, logos, styles, and data triggers.

---

##  Installation

1. Place these files on your server (e.g., in `phan/widgets/AirAware/`) (note the caps/camelcase in our AirAware directory - feel free to rename - you'll need to change these locations in the .js file if you do):
   ```
   - phan_airaware_widget.js
   - phan_airaware_widget.css
   - phan_airaware_data.php
   - phan_airaware_config.php
   ```

2. Link them in your HTML:
   ```html
   <link rel="stylesheet" href="/phan/widgets/AirAware/phan_airaware_widget.css">
   <script src="/phan/widgets/AirAware/phan_airaware_widget.js"></script>
   ```

3. Add this to initialize the widget on page load:
   ```html
   <script>
     document.addEventListener("DOMContentLoaded", () => {
       AirAware.initPopup({ containerId: "phan-airaware-widget", showClose: true });
     });
   </script>
   ```

4. (Optional) For a full-page dropdown version:
   ```js
   AirAware.initPageView('phan-airaware-widget-full');
   ```

---

##  Configuration

### API Keys
Replace the default placeholders in `phan_airaware_config.php`:
```php
return [
  'tokens' => [
    'ip'      => 'YOUR_FINDIP_TOKEN',
    'air'     => 'YOUR_WAQI_TOKEN',
    'weather' => 'YOUR_OPENWEATHERMAP_TOKEN'
  ],
  'urls' => [
    'ip'      => 'https://api.findip.net/${ip}/?token=',
    'air'     => 'http://api.waqi.info/feed/geo:${lat};${lon}/?token=',
    'weather' => 'https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid='
  ]
];
```

 Need tokens? Sign up here:
- **FindIP**: https://findip.net
- **WAQI (Air Quality Index)**: https://aqicn.org/data-platform/token/
- **OpenWeatherMap**: https://home.openweathermap.org/api_keys

---

### Endpoints & Custom Data Sources
If you’d prefer to pull data from custom sources, modify the URLs in `phan_airaware_config.php`. For example:
```php
'urls' => [
  'covid_state' => 'https://yourdomain.com/data/covid/states.json',
  'flu_site'    => 'https://yourdomain.com/data/flu/sites.json',
  // etc.
],
```

Make sure your JSON matches the structure expected by the widget, or update the parsing logic in `phan_airaware_widget.js`.

---

##  Customization

### Sizing & Styling
- Adjust sizing with the CSS variable in `phan_airaware_widget.css`:
  ```css
  :root {
    --wwaq-scale: 0.8; /* Scale widget size (1 = 100%) */
  }
  ```
- Override logo or CLEAR icon:
  ```css
  #phan-environment-widget {
    --ww-logo-image: url('/assets/my-logo.png');
    --ww-clear-image: url('/assets/my-clear-icon.svg');
  }
  ```

### Scope Control
By default, the widget will hide when user location resolves outside the U.S./North America. You can extend or localize the scope by modifying the IP location logic in the JS file if needed. This is planned for future iterations.

---

##  Localization & Fallbacks
- Countries outside the supported scope will not see the widget.
- If an API fails (e.g. WAQI or CDC data), the widget either shows "No Data" or gracefully hides that section.

---

## 🤝 Contribution & Attribution
Interested in improving AirAware? Contributions are welcome! Feel free to fork the repository and submit pull requests.

This project is developed under the **PHAN (Public Health Action Network)** initiative. If using publicly, attribution is appreciated:

```
Powered by PHAN — provided by PHAN.global
```
