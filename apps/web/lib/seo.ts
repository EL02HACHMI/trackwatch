export const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001";

export const siteConfig = {
  name: "TrackWatch",
  url: siteUrl,
  title: "TrackWatch - Surveillez les prix, stocks et changements de pages web",
  description:
    "TrackWatch surveille les prix, stocks, annonces et contenus publics sur le web, puis vous prévient quand une information importante change.",
  locale: "fr_FR",
  twitterHandle: "@trackwatch"
};

export function absoluteUrl(path = "/") {
  return new URL(path, siteConfig.url).toString();
}

export const noIndexRobots = {
  index: false,
  follow: false,
  nocache: true
};
