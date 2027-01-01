import photo from "@/assets/aarab.jpg?inline";

// An easter egg: a few codenames show a photo instead of the avatar the player picked. It only
// changes what is drawn. The picked avatar is still what is saved and sent.
//
// The photo is built into the script (6 KB), so there is no download that can fail, and no link to
// Instagram, whose picture addresses stop working after a few days.

const SECRET_NAMES = new Set(["caya", "aarab", "aarabii"]);

/** The name without what keyboards and the server add to it: case, spaces, and " 2" when it is taken. */
function plainName(name: string): string {
  return name
    .normalize("NFKC")
    .toLowerCase()
    // The dot a Turkish capital I leaves behind, and characters nobody can see
    .replace(/[\u0307\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(?: \d{1,3})+$/, "");
}

/** The photo for a secret codename, and null for everybody else. */
export function secretFace(name: string): string | null {
  return SECRET_NAMES.has(plainName(name)) ? photo : null;
}
