import { createFileRoute } from "@tanstack/react-router";
import App from "@/app/App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "convo — ログインなしチャットと会員チャット" },
      { name: "description", content: "ログインなしで参加できるチャットルーム。部屋を検索して、会員チャットと複数の部屋を行き来できます。" },
      { property: "og:title", content: "convo — ログインなしチャットと会員チャット" },
      { property: "og:description", content: "ログインなしで参加できるチャットルーム。部屋を検索して、会員チャットと複数の部屋を行き来できます。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "google-site-verification", content: "lBTiy6cvZHUF0tKkqVDWq-hbiJEY1oaUbTKrrMOwDgg" },
    ],
  }),
  component: App,
});
