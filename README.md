# Daily Tech Newsletter

A no-paid-API starter project for an English + Myanmar technology-news workflow.

## Features
- GitHub Actions collects RSS headline metadata daily.
- GitHub Pages hosts the static editor.
- Select stories and write your own English and Myanmar summaries.
- Open original articles and Google Translate Burmese links.
- Export a standalone blog-ready HTML draft.
- Record image source/licence details before publication.

## Setup
1. Upload all repository files and folders.
2. In GitHub, open **Settings → Actions → General → Workflow permissions** and select **Read and write permissions**. Save.
3. Open **Actions → Collect technology news → Run workflow**.
4. Wait for the workflow to finish. It commits `data/news.json`.
5. Open **Settings → Pages**. Under Build and deployment, select **Deploy from a branch**, choose `main` and `/ (root)`, then Save.
6. Open `https://usm-sg.github.io/daily-tech-newsletter/`.

The scheduled workflow runs at 23:30 UTC (07:30 Singapore time). GitHub scheduled jobs can be delayed and run from the default branch.

## Notes
- This starter fetches public RSS metadata; it does not republish full articles.
- RSS availability and feed terms can change. A feed may fail without stopping other feeds.
- No AI API is used. Summaries and Myanmar translations are written/edited by the publisher.
- Google Translate links open the original URL in a translation view; some sites may block translation or require login.
- Verify facts, copyright, image permissions and publisher terms before publishing.
- GitHub Pages is static hosting. The workflow updates JSON data in the repository; it does not publish to Blogger or WordPress.
