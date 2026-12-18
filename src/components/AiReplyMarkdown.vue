<template>
  <div class="ai-reply-markdown" v-html="rendered" />
</template>

<script setup>
import { computed } from 'vue'
import MarkdownIt from 'markdown-it'

const props = defineProps({ content: { type: String, required: true } })
// Keep backend citations such as [1] literal. Disallow HTML and external images.
const markdown = new MarkdownIt({ html: false, breaks: true })
  .disable('reference')
const validateLink = markdown.validateLink
markdown.validateLink = url => validateLink(url) &&
  (!/^[a-z][\w+.-]*:/i.test(url) || /^https?:\/\//i.test(url))

markdown.renderer.rules.image = (tokens, index) => markdown.utils.escapeHtml(tokens[index].content)
markdown.renderer.rules.table_open = () =>
  '<div class="ai-table-scroll" role="region" aria-label="AI 回复表格" tabindex="0"><table>'
markdown.renderer.rules.table_close = () => '</table></div>'

const rendered = computed(() => markdown.render(props.content))
</script>

<style scoped>
.ai-reply-markdown { min-width: 0; overflow-wrap: anywhere; }
.ai-reply-markdown :deep(> :first-child) { margin-top: 0; }
.ai-reply-markdown :deep(> :last-child) { margin-bottom: 0; }
.ai-reply-markdown :deep(p),
.ai-reply-markdown :deep(ul),
.ai-reply-markdown :deep(ol) { margin: .65em 0; }
.ai-reply-markdown :deep(ul),
.ai-reply-markdown :deep(ol) { padding-inline-start: 1.6em; }
.ai-reply-markdown :deep(li + li) { margin-top: .2em; }
.ai-reply-markdown :deep(h1),
.ai-reply-markdown :deep(h2),
.ai-reply-markdown :deep(h3),
.ai-reply-markdown :deep(h4),
.ai-reply-markdown :deep(h5),
.ai-reply-markdown :deep(h6) { font-size: 1.07em; margin: .85em 0 .35em; line-height: 1.45; }
.ai-reply-markdown :deep(h1) { font-size: 1.25em; }
.ai-reply-markdown :deep(h2) { font-size: 1.15em; }
.ai-reply-markdown :deep(blockquote) {
  border-inline-start: 3px solid var(--ai-line);
  margin: .65em 0;
  padding: 2px 12px;
  color: var(--ai-muted);
}
.ai-reply-markdown :deep(hr) { border: 0; border-top: 1px solid var(--ai-line); margin: .85em 0; }
.ai-reply-markdown :deep(a) { color: var(--ai-blue); }
.ai-reply-markdown :deep(pre),
.ai-reply-markdown :deep(.ai-table-scroll) { max-width: 100%; overflow-x: auto; margin: .7em 0; }
.ai-reply-markdown :deep(pre) { padding: 8px 10px; background: var(--ai-soft); border-radius: 6px; }
.ai-reply-markdown :deep(table) { border-collapse: collapse; width: max-content; min-width: 100%; }
.ai-reply-markdown :deep(th),
.ai-reply-markdown :deep(td) { padding: 5px 9px; border: 1px solid var(--ai-line); min-width: 5em; max-width: 24em; }
.ai-reply-markdown :deep(th) { background: var(--ai-soft); }
</style>
