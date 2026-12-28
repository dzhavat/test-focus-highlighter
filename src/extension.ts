import * as vscode from "vscode";
import { tsquery } from "@phenomnomnominal/tsquery";
import { Node } from "typescript";

const TEST_QUERY =
	"CallExpression > Identifier.expression[name=/^[fx](describe|it)$/]";
const ONLY_QUERY = 'PropertyAccessExpression > Identifier[name="only"]';

type TestKind = "focused" | "skipped";
let focusedDecoration: vscode.TextEditorDecorationType;
let skippedDecoration: vscode.TextEditorDecorationType;

export function activate(context: vscode.ExtensionContext): void {
	let activeEditor = vscode.window.activeTextEditor;

	focusedDecoration = createTextEditorDecoration(context, "focused");
	skippedDecoration = createTextEditorDecoration(context, "skipped");
	context.subscriptions.push(focusedDecoration, skippedDecoration);

	vscode.window.onDidChangeActiveTextEditor(
		(editor) => {
			activeEditor = editor;

			if (editor) {
				decorate(editor);
			}
		},
		null,
		context.subscriptions,
	);

	vscode.workspace.onDidChangeTextDocument(
		(event) => {
			if (activeEditor && activeEditor.document === event.document) {
				decorate(activeEditor);
			}
		},
		null,
		context.subscriptions,
	);

	if (activeEditor) {
		decorate(activeEditor);
	}
}

function createTextEditorDecoration(
	context: vscode.ExtensionContext,
	kind: TestKind,
) {
	const focused = kind === "focused";
	return vscode.window.createTextEditorDecorationType({
		overviewRulerLane: 4,
		gutterIconPath: context.asAbsolutePath(
			focused ? "/images/stop.svg" : "/images/warning.svg",
		),
		overviewRulerColor: new vscode.ThemeColor(
			focused ? "editorError.foreground" : "editorWarning.foreground",
		),
		gutterIconSize: "1rem",
	});
}

function decorate(activeEditor: vscode.TextEditor) {
	if (!isSpecFile(activeEditor.document)) {
		return;
	}

	const source = tsquery.ast(activeEditor.document.getText());
	const decorations: Record<TestKind, vscode.DecorationOptions[]> = {
		focused: [],
		skipped: [],
	};

	for (const result of tsquery(source, TEST_QUERY)) {
		const kind = result.getText().startsWith("x") ? "skipped" : "focused";
		decorations[kind].push(
			createDecorationOption(activeEditor, result.parent.parent, kind),
		);
	}

	for (const result of tsquery(source, ONLY_QUERY)) {
		decorations.focused.push(
			createDecorationOption(
				activeEditor,
				result.parent.parent.parent,
				"focused",
			),
		);
	}

	activeEditor.setDecorations(focusedDecoration, decorations.focused);
	activeEditor.setDecorations(skippedDecoration, decorations.skipped);
}

function isSpecFile(document: vscode.TextDocument): boolean {
	const fileNameEndsWith = /[-.](spec|cy)\.(js|ts|mjs)$/;

	return !document.isUntitled && fileNameEndsWith.test(document.fileName);
}

function createDecorationOption(
	activeEditor: vscode.TextEditor,
	node: Node,
	kind: TestKind,
) {
	const startPosition = activeEditor.document.positionAt(node.getStart());
	const endPosition = activeEditor.document.positionAt(node.getEnd());

	const decoration: vscode.DecorationOptions = {
		range: new vscode.Range(startPosition, endPosition),
		hoverMessage: new vscode.MarkdownString(
			kind === "focused"
				? "$(stop) Focused test. Be careful not to commit it!"
				: "$(warning) Skipped test. This test will not run.",
			true,
		),
	};

	return decoration;
}

export function deactivate() {}
