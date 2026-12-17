export function getPrintRoot() {
	let root = document.getElementById("print-root");
	if (!root) {
		root = document.createElement("div");
		root.id = "print-root";
		document.body.appendChild(root);
	}
	return root;
}
