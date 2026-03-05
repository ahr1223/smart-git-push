import * as vscode from 'vscode';
import { exec } from 'child_process';

function runCommand(command: string, cwd: string): Promise<string> {
    return new Promise((resolve, reject) => {
        exec(command, { cwd }, (err, stdout, stderr) => {
            if (err) {
                reject(stderr || err.message);
            } else {
                resolve(stdout);
            }
        });
    });
}

export function activate(context: vscode.ExtensionContext) {

    const disposable = vscode.commands.registerCommand(
        'smartgitpush.start',
        async () => {

            const workspaceFolders = vscode.workspace.workspaceFolders;
            if (!workspaceFolders) {
                vscode.window.showErrorMessage("No workspace folder found ❌");
                return;
            }

            const rootPath = workspaceFolders[0].uri.fsPath;

            try {
                const statusOutput = await runCommand('git status --porcelain', rootPath);

                const files = statusOutput
                    .split('\n')
                    .filter(line => line.trim() !== '')
                    .map(line => line.slice(3));

                if (files.length === 0) {
                    vscode.window.showInformationMessage("No changes detected ✅");
                    return;
                }

                const selected = await vscode.window.showQuickPick(files, {
                    canPickMany: true,
                    placeHolder: "Select files to stage"
                });

                if (!selected || selected.length === 0) {
                    vscode.window.showWarningMessage("No files selected ❌");
                    return;
                }

                await runCommand(`git add ${selected.join(' ')}`, rootPath);

                const nextAction = await vscode.window.showQuickPick(
                    ["Continue with Push", "Manage Branches", "Cancel"],
                    { placeHolder: "Next action" }
                );

                if (nextAction === "Cancel" || !nextAction) {return;}

                // 🔥 BRANCH MANAGER INSIDE SAME FLOW
                if (nextAction === "Manage Branches") {

                    const action = await vscode.window.showQuickPick(
                        ["Create Branch", "Switch Branch", "Delete Branch", "Rename Branch"],
                        { placeHolder: "Select branch action" }
                    );

                    if (!action) {return;}

                    const branchOutput = await runCommand('git branch', rootPath);

                    const branches = branchOutput
                        .split('\n')
                        .map(b => b.replace('*', '').trim())
                        .filter(b => b !== '');

                    if (action === "Create Branch") {
                        const name = await vscode.window.showInputBox({
                            prompt: "Enter new branch name"
                        });
                        if (name) {
                            await runCommand(`git checkout -b ${name}`, rootPath);
                            vscode.window.showInformationMessage(`Branch ${name} created 🚀`);
                        }
                    }

                    else if (action === "Switch Branch") {
                        const selectedBranch = await vscode.window.showQuickPick(branches);
                        if (selectedBranch) {
                            await runCommand(`git checkout ${selectedBranch}`, rootPath);
                            vscode.window.showInformationMessage(`Switched to ${selectedBranch} ✅`);
                        }
                    }

                    else if (action === "Delete Branch") {
                        const selectedBranch = await vscode.window.showQuickPick(branches);
                        if (selectedBranch) {
                            await runCommand(`git branch -d ${selectedBranch}`, rootPath);
                            vscode.window.showInformationMessage(`Deleted ${selectedBranch} 🗑️`);
                        }
                    }

                    else if (action === "Rename Branch") {
                        const selectedBranch = await vscode.window.showQuickPick(branches);
                        if (selectedBranch) {
                            const newName = await vscode.window.showInputBox({
                                prompt: "Enter new branch name"
                            });
                            if (newName) {
                                await runCommand(`git branch -m ${selectedBranch} ${newName}`, rootPath);
                                vscode.window.showInformationMessage(`Renamed to ${newName} ✏️`);
                            }
                        }
                    }

                    return; // Stop push after branch management
                }

                // 🔥 Continue Push Flow
                const message = await vscode.window.showInputBox({
                    prompt: "Enter commit message"
                });

                if (!message) {
                    vscode.window.showWarningMessage("Commit cancelled ❌");
                    return;
                }

                await runCommand(`git commit -m "${message}"`, rootPath);
                await runCommand('git push -u origin HEAD', rootPath);

                vscode.window.showInformationMessage("🚀 Smart Push Completed!");

            } catch (error: any) {
                vscode.window.showErrorMessage("Error: " + error);
            }
        }
    );

    context.subscriptions.push(disposable);
}

export function deactivate() {}