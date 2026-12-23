/** True while the in-page editor is open (`html[data-editing]`): the page's own shortcuts stay silent. */
export function isEditing(): boolean {
  return document.documentElement.hasAttribute("data-editing");
}
