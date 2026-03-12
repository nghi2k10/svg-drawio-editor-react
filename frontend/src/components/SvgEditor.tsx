import React, { useRef, useState, useEffect, useCallback } from "react";

interface DrawioMessage {
  event?: string;
  data?: string;
}

export default function SvgEditor() {
    const [darkMode, setDarkMode] = useState(false)
    const [fileName, setFileName] = useState("")
    const [editorReady, setEditorReady] = useState<boolean>(false);
    const [svgContent, setSvgContent] = useState("")

    const iframeRef = useRef<HTMLIFrameElement>(null)
    const iframeSrc =
        "https://embed.diagrams.net/?embed=1&proto=json&spin=1&ui=max";

    const toggleDarkMode = () => setDarkMode(!darkMode)

    const postMessage = useCallback((msg: object) => {
        iframeRef.current?.contentWindow?.postMessage(JSON.stringify(msg), "*");
    }, []);

    useEffect(() => {
        const handler = (evt: MessageEvent) => {
            let msg: DrawioMessage | string = evt.data;

            if (typeof msg === "string") {
                try {
                    msg = JSON.parse(msg);
                } catch {
                    return;
                }
            }

            const message = msg as DrawioMessage;

            switch (message.event) {
                case "init":
                    setEditorReady(true);
                    console.log("Draw.io ready");
                    break;

                case "save":
                    console.log("Save event received");

                    // sau khi save -> export svg mới
                    postMessage({
                        action: "export",
                        format: "xmlsvg",
                        xmlsvg: true,
                        spin: "Exporting..."
                        });
                    break;

                case "export":
                    if (message.data) {

                        const svg = cleanDrawioSvg(message.data);

                        setSvgContent(svg);

                        const blob = new Blob(
                        [new TextEncoder().encode(svg)],
                        { type: "image/svg+xml;charset=utf-8" }
                        );

                        const url = URL.createObjectURL(blob);

                        const a = document.createElement("a");
                        a.href = url;
                        a.download = fileName || "export.svg";
                        a.click();

                        URL.revokeObjectURL(url);
                    }
                    break;
                }
        };

        window.addEventListener("message", handler);
        return () => window.removeEventListener("message", handler);
    }, [fileName, postMessage]);
    // upload SVG
    const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        setFileName(file.name)

        const text = await file.text()

        setSvgContent(text)

        // load vào draw.io
        postMessage({
            action: "load",
            autosave: 1,
            xml: text,
        });
    }

    // export SVG
    const exportSvg = () => {
        if (!editorReady) {
            alert("Editor not ready");
            return;
        }

        const blob = new Blob([svgContent], { type: "image/svg+xml" })
        const url = URL.createObjectURL(blob)

        const a = document.createElement("a")
        a.href = url
        a.download = fileName || "export.svg"
        a.click()

        URL.revokeObjectURL(url)
    }

    return (
        <div className={darkMode ? "dark-mode container" : "container"}>
        <button className="toggle-dark-mode" onClick={toggleDarkMode}>
            ダークモード切替
        </button>

        {/* Drawio */}
        <section>
            <h2>Drawio Integration Editor</h2>

            <div className="button-group">
            <input type="file" accept=".svg" onChange={handleFile} />

            <input
                type="text"
                value={fileName}
                placeholder="選択されたファイル名"
                readOnly
            />
            </div>

            <div className="buttons">
            <button onClick={exportSvg}>出力</button>
            </div>

            <iframe
            ref={iframeRef}
            title="drawio"
            src={iframeSrc}
            />

            <div id="status">Drawio準備中...</div>
        </section>

        {/* SVG viewer */}
        <section>
            <h2>SVG Viewer</h2>

            <div
            id="svgViewer"
            dangerouslySetInnerHTML={{ __html: svgContent }}
            />
        </section>
        </div>
    )

    function cleanDrawioSvg(data: string): string {
        let svg = data;

        // nếu là data URI
        if (svg.startsWith("data:image/svg+xml")) {

            if (svg.includes("base64,")) {

                const base64 = svg.split("base64,")[1];

                const binary = atob(base64);
                const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));

                svg = new TextDecoder("utf-8").decode(bytes);

            } else if (svg.includes(",")) {
                svg = decodeURIComponent(svg.split(",")[1]);
            }
        }

        svg = svg.trim();

        // thêm header nếu thiếu
        if (!svg.startsWith("<?xml")) {

            const header = `
            <?xml version="1.0" encoding="UTF-8"?>
            <!-- Do not edit this file with editors other than draw.io -->
            <!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN"
            "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
            `.replace(/^\s+/gm, '');

            svg = header + svg;
        }

        return svg;
        }
}