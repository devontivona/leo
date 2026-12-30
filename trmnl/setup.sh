#!/usr/bin/env bash
# One-time (and re-runnable) setup for the TRMNL display's services.
#   trmnl/setup.sh         start Chrome + LaraPaper, create the LaraPaper account
#                          and image plugin, and save their ids to .env.local
#   trmnl/setup.sh pair    let a TRMNL join for 15 minutes, then give it Leo's screen
set -euo pipefail
cd "$(dirname "$0")/.."
ENV=trmnl/.env
compose() { docker compose -f trmnl/docker-compose.yml --env-file "$ENV" "$@"; }
get() { grep "^$2=" "$1" 2>/dev/null | cut -d= -f2- || true; }
put() { # file key value: add or replace
  touch "$1"; chmod 600 "$1"
  local tmp; tmp="$(mktemp)"; grep -v "^$2=" "$1" > "$tmp" || true
  [ ! -s "$tmp" ] || [ -z "$(tail -c1 "$tmp")" ] || echo >> "$tmp"
  echo "$2=$3" >> "$tmp"; cat "$tmp" > "$1"; rm "$tmp"
}
# Runs PHP in LaraPaper. Values go in as environment variables, never as code.
php() { compose exec -T -e LP_EMAIL="$(get $ENV LARAPAPER_EMAIL)" -e LP_PASSWORD="$(get $ENV LARAPAPER_PASSWORD)" larapaper php artisan tinker --execute="$1"; }

[ -n "$(get $ENV LARAPAPER_APP_KEY)" ] || put $ENV LARAPAPER_APP_KEY "base64:$(openssl rand -base64 32)"
[ -n "$(get $ENV LARAPAPER_URL)" ] || put $ENV LARAPAPER_URL "http://$(hostname -I | awk '{print $1}'):4567"
[ -n "$(get $ENV LARAPAPER_EMAIL)" ] || put $ENV LARAPAPER_EMAIL leo@leo.local
[ -n "$(get $ENV LARAPAPER_PASSWORD)" ] || put $ENV LARAPAPER_PASSWORD "$(openssl rand -hex 12)"

compose up -d --wait

if [ "${1:-}" = pair ]; then
  php '$u=App\Models\User::first(); $u->update(["assign_new_devices_until"=>now()->addMinutes(15)]);' >/dev/null
  cat <<MSG
Ready for 15 minutes. On the TRMNL X:
  1. Open its Wi-Fi setup, then join the TRMNL Wi-Fi network it creates.
     Older firmware (a middle tap just shows the logo): hold the left and right ends
     of the touch bar together until the screen blinks, then hold the middle.
     Firmware 1.8.18 or later: tap the middle, then Settings, then Reset Wi-Fi.
  2. In the page that opens: Advanced → Server → $(get $ENV LARAPAPER_URL)
  3. Connect it to your Wi-Fi.
Waiting for it to check in…
MSG
  for _ in $(seq 180); do
    # Any device without a playlist is new: give it Leo's screen.
    out="$(php '
      $u=App\Models\User::first(); $p=App\Models\Plugin::where("name","Leo")->where("plugin_type","image_webhook")->firstOrFail();
      foreach (App\Models\Device::where("user_id",$u->id)->get() as $d) {
        if (App\Models\Playlist::where("device_id",$d->id)->exists()) continue;
        $l=App\Models\Playlist::create(["device_id"=>$d->id,"name"=>"Leo","is_active"=>true,"refresh_time"=>300]);
        App\Models\PlaylistItem::create(["playlist_id"=>$l->id,"plugin_id"=>$p->id,"order"=>0,"is_active"=>true]);
        // The released LaraPaper does not know the X by its firmware name yet.
        $m=$d->deviceModel ?? App\Models\DeviceModel::where("name","v2")->first();
        $d->update(["default_refresh_interval"=>300,"device_model_id"=>$m?->id,"width"=>$m->width ?? 1872,"height"=>$m->height ?? 1404]);
        $u->update(["assign_new_devices_until"=>null]);
        echo "PAIRED ".$d->friendly_id." model=".($m->label ?? "unknown");
      }')"
    if [[ "$out" == *PAIRED* ]]; then echo "✓ $out"; exit 0; fi
    sleep 5
  done
  echo "No TRMNL checked in. Run 'trmnl/setup.sh pair' to try again." >&2; exit 1
fi

out="$(php '
  $u=App\Models\User::first();
  if (!$u) { $u=App\Models\User::create(["name"=>"Leo","email"=>getenv("LP_EMAIL"),"password"=>Illuminate\Support\Facades\Hash::make(getenv("LP_PASSWORD"))]); $u->forceFill(["email_verified_at"=>now(),"timezone"=>"America/Los_Angeles"])->save(); }
  $p=App\Models\Plugin::where("name","Leo")->where("plugin_type","image_webhook")->first()
    ?? App\Models\Plugin::create(["uuid"=>(string) Illuminate\Support\Str::uuid(),"user_id"=>$u->id,"name"=>"Leo","plugin_type"=>"image_webhook","data_strategy"=>"static","data_stale_minutes"=>60]);
  echo "UUID=".$p->uuid."\n";')"
uuid="$(sed -n 's/.*UUID=\([0-9a-f-]*\).*/\1/p' <<<"$out")"
[ -n "$uuid" ] || { echo "LaraPaper setup failed: $out" >&2; exit 1; }
put .env.local LARAPAPER_PLUGIN_UUID "$uuid"
if [ -z "$(get .env.local LARAPAPER_API_TOKEN)" ]; then
  tok="$(php 'echo "TOKEN=".App\Models\User::first()->createToken("leo")->plainTextToken."\n";' | sed -n 's/.*TOKEN=\(.*\)/\1/p')"
  [ -n "$tok" ] || { echo "could not create a LaraPaper API token" >&2; exit 1; }
  put .env.local LARAPAPER_API_TOKEN "$tok"
fi
[ -n "$(get .env.local LEO_DISPLAY_TOKEN)" ] || put .env.local LEO_DISPLAY_TOKEN "$(openssl rand -hex 24)"
echo "✓ LaraPaper is ready at $(get $ENV LARAPAPER_URL) (login is in $ENV). Next: trmnl/setup.sh pair"
