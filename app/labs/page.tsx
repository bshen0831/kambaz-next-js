import Link from "next/link";

export default function Labs() {
    return (
        <div id="wd-labs">
            <h1>Labs</h1>
            <ul>
                <li>Brian Shen, CS 5610 Fall 2026</li>
                <li>Minghua Lei, CS 5610 Fall 2026</li>
                <li>
                    <a href="https://github.com/bshen0831/kambaz-next-js" id="wd-github" target="_blank" rel="noopener noreferrer">
                        Github Link
                    </a>
                </li>
                <li>
                    <a href="https://github.com/bshen0831/webdev-server/tree/a5" id="wd-server-github" target="_blank" rel="noopener noreferrer">
                        Server Github Link
                    </a>
                </li>
                <li>
                    <a href="https://webdev-server-31i9.onrender.com" id="wd-server-url" target="_blank" rel="noopener noreferrer">
                        Server Deployment URL
                    </a>
                </li>
                <li>
                    <Link href="/labs/lab1" id="wd-lab1-link">
                        Lab 1: HTML Examples
                    </Link>
                </li>
                <li>
                    <Link href="/labs/lab2" id="wd-lab2-link">
                        Lab 2: CSS Basics
                    </Link>
                </li>
                <li>
                    <Link href="/labs/lab3" id="wd-lab3-link">
                        Lab 3: JavaScript Fundamentals
                    </Link>
                </li>
                <li>
                    <Link href="/labs/lab4" id="wd-lab4-link">
                        Lab 4
                    </Link>
                </li>
                <li>
                    <Link href="/labs/lab5" id="wd-lab5-link">
                        Lab 5
                    </Link>
                </li>
                <li>
                    <Link href="/labs/lab6" id="wd-lab6-link">
                        Lab 6
                    </Link>
                </li>
                <li>
                    <Link href="../" id="wd-kambaz-link">
                        Kambaz
                    </Link>
                </li>

            </ul>
        </div >
    );
}