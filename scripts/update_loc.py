from datetime import datetime, timezone
import os
import re
import sys
import time
import requests

USERNAME = os.environ.get("GITHUB_ACTOR") or "gowtham2thrive"
TOKEN = os.environ.get("GITHUB_TOKEN")
REQUEST_TIMEOUT_SECONDS = 30


def create_session():
    session = requests.Session()
    session.headers.update({"Accept": "application/vnd.github.v3+json"})
    if TOKEN:
        session.headers["Authorization"] = f"Bearer {TOKEN}"
    else:
        print("Warning: No GITHUB_TOKEN provided. API limits will be restricted.")
    return session


def get_public_repos(session, username):
    repos = []
    page = 1
    while True:
        url = (
            f"https://api.github.com/users/{username}/repos"
            f"?type=owner&per_page=100&page={page}"
        )
        try:
            response = session.get(url, timeout=REQUEST_TIMEOUT_SECONDS)
        except requests.RequestException as exc:
            print(f"Network error fetching repos: {exc}")
            sys.exit(1)

        if response.status_code != 200:
            print(f"Error fetching repos: {response.status_code} - {response.text}")
            sys.exit(1)

        try:
            data = response.json()
        except ValueError as exc:
            print(f"Invalid JSON response fetching repos: {exc}")
            sys.exit(1)
        if not data:
            break

        for repo in data:
            # Skip forks to count only original work
            if not repo.get("fork", False):
                repos.append(repo["name"])
        page += 1
    return repos


def parse_contributor_loc(data, username):
    added = 0
    deleted = 0
    target = username.lower()
    if isinstance(data, list):
        for contributor in data:
            author = contributor.get("author")
            if author and author.get("login", "").lower() == target:
                for week in contributor.get("weeks", []):
                    added += week.get("a", 0)
                    deleted += week.get("d", 0)
    return added, deleted


def fetch_repo_stats_once(session, username, repo_name):
    url = f"https://api.github.com/repos/{username}/{repo_name}/stats/contributors"
    try:
        response = session.get(url, timeout=REQUEST_TIMEOUT_SECONDS)
    except requests.RequestException as exc:
        return "error", f"Network error for {repo_name}: {exc}"

    if response.status_code == 200:
        try:
            return "ok", parse_contributor_loc(response.json(), username)
        except ValueError as exc:
            return "error", f"Invalid JSON for {repo_name}: {exc}"
    if response.status_code == 202:
        return "pending", None
    if response.status_code == 204:
        return "ok", (0, 0)
    if response.status_code in (404, 422, 451):
        # 404/451: inaccessible/unavailable; 422: repo exceeds GitHub's 10k-commit stats cache limit
        print(f"Skipping {repo_name}: HTTP {response.status_code}")
        return "ok", (0, 0)
    if response.status_code in (401, 403, 429):
        return "fatal", f"API auth/rate-limit error for {repo_name}: {response.status_code} - {response.text}"
    return "error", f"Error for {repo_name}: {response.status_code} - {response.text}"


def collect_all_loc(session, username, repos):
    total_added = 0
    total_deleted = 0
    pending = list(repos)
    max_rounds = 8

    for round_idx in range(max_rounds):
        if not pending:
            break
        if round_idx > 0:
            wait_sec = min(6, 2 + round_idx)
            print(f"Waiting {wait_sec}s for {len(pending)} pending repo stats...")
            time.sleep(wait_sec)

        next_pending = []
        for repo_name in pending:
            if round_idx == 0:
                print(f"Fetching stats for {repo_name}...")
            status, payload = fetch_repo_stats_once(session, username, repo_name)
            if status == "ok":
                added, deleted = payload
                total_added += added
                total_deleted += deleted
            elif status == "pending":
                next_pending.append(repo_name)
            elif status == "fatal":
                print(payload)
                sys.exit(1)
            else:
                print(payload)
                sys.exit(1)
        pending = next_pending

    if pending:
        print(f"Warning: Timed out waiting for stats on {len(pending)} repo(s): {', '.join(pending)}")
        if len(pending) == len(repos):
            print("Error: All repositories timed out returning stats.")
            sys.exit(1)

    return total_added, total_deleted


def format_number(num):
    if num >= 999_950:
        return f"{num / 1_000_000:.1f}M"
    if num >= 1000:
        return f"{num / 1000:.1f}k"
    return str(num)


_CHAR_WIDTHS = {
    "0": 6.4, "1": 4.7, "2": 6.4, "3": 6.4, "4": 6.7,
    "5": 6.4, "6": 6.5, "7": 6.2, "8": 6.4, "9": 6.5,
    ".": 2.8, "k": 6.1, "M": 10.7, "+": 8.0, "\u2212": 8.0,
    " ": 3.2,
}


def estimate_text_width(text):
    """Estimate rendered pixel width at 11.5px semi-bold system sans."""
    return sum(_CHAR_WIDTHS.get(ch, 6.5) for ch in text)


def render_loc_svg(added_str, deleted_str, updated_at=None):
    """Render the glassmorphic LOC pill SVG with pixel-snapped crispness."""
    if updated_at is None:
        updated_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    added_num = f"+{added_str}"
    deleted_num = f"\u2212{deleted_str}"

    # Calibrated widths at 11.5px (700-weight number + 500-weight label)
    w_add = estimate_text_width(f"{added_num} ") * 1.04 + 34.5
    w_del = estimate_text_width(f"{deleted_num} ") * 1.04 + 40.5

    x_add_start = 38.0
    add_cx = round(x_add_start + w_add / 2, 1)
    divider_x = round(x_add_start + w_add + 11.0)
    x_del_start = divider_x + 12.0
    del_cx = round(x_del_start + w_del / 2, 1)
    total_w = round(x_del_start + w_del + 14.5)
    h = 30
    rect_w = total_w - 1.5

    return f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="{total_w}" height="{h}" viewBox="0 0 {total_w} {h}" fill="none">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="{total_w}" y2="{h}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#2F81F7" stop-opacity="0.08"/>
    </linearGradient>
    <linearGradient id="bd" x1="0" y1="0" x2="{total_w}" y2="{h}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.78"/>
      <stop offset="100%" stop-color="#2F81F7" stop-opacity="0.52"/>
    </linearGradient>
    <linearGradient id="g" x1="0" y1="0" x2="{total_w}" y2="{h}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#2F81F7"/>
    </linearGradient>
  </defs>
  <rect x="0.75" y="0.75" width="{rect_w}" height="28.5" rx="14.25" fill="url(#bg)" stroke="url(#bd)" stroke-width="1.25"/>
  <circle cx="20" cy="15" r="8.5" fill="url(#g)" fill-opacity="0.16"/>
  <path d="M17.5 12L14.5 15L17.5 18M22.5 12L25.5 15L22.5 18M21 11L19 19" stroke="url(#g)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="{add_cx}" y="19" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,'DejaVu Sans',sans-serif" font-size="11.5" fill="#2BB84F"><tspan font-weight="700">{added_num}</tspan><tspan font-weight="500"> Added</tspan></text>
  <rect x="{divider_x}" y="9" width="1" height="12" rx="0.5" fill="url(#g)" fill-opacity="0.55"/>
  <text x="{del_cx}" y="19" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,'DejaVu Sans',sans-serif" font-size="11.5" fill="#F85149"><tspan font-weight="700">{deleted_num}</tspan><tspan font-weight="500"> Deleted</tspan></text>
  <!-- updated: {updated_at} -->
</svg>'''


def main():
    with create_session() as session:
        print(f"Fetching public repositories for {USERNAME}...")
        repos = get_public_repos(session, USERNAME)
        print(f"Found {len(repos)} original public repositories.")

        total_added, total_deleted = collect_all_loc(session, USERNAME, repos)

    print(f"Total Added: {total_added}")
    print(f"Total Deleted: {total_deleted}")

    added_str = format_number(total_added)
    deleted_str = format_number(total_deleted)
    svg_content = render_loc_svg(added_str, deleted_str)

    with open("loc_badge.svg", "w", encoding="utf-8", newline="\n") as f:
        f.write(svg_content)

    with open("README.md", "r", encoding="utf-8") as f:
        readme = f.read()

    pattern = r"<!-- loc-badge-start -->.*?<!-- loc-badge-end -->"
    replacement = (
        f"<!-- loc-badge-start -->\n"
        f'  <a href="https://github.com/{USERNAME}?tab=repositories">'
        f'<img src="loc_badge.svg" height="30" alt="Lines of Code" /></a>\n'
        f"  <!-- loc-badge-end -->"
    )

    new_readme, replacements = re.subn(
        pattern,
        lambda _: replacement,
        readme,
        count=1,
        flags=re.DOTALL,
    )
    if replacements == 0:
        print("Error: Could not find loc-badge markers in README.md.")
        sys.exit(1)

    with open("README.md", "w", encoding="utf-8", newline="\n") as f:
        f.write(new_readme)

    print("README.md has been updated.")


if __name__ == "__main__":
    main()
