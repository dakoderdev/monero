const LINT_DIRECTIVE =
  /^\s*(eslint-disable|eslint-enable|eslint-disable-line|eslint-disable-next-line|eslint\s|global\s|globals\s|exported\s|prettier-ignore)/;
const LICENSE_HEADER = /\b(license|copyright|SPDX-License-Identifier)\b/i;
const TEST_FILE_NOTE = /^\s*(Bug|Edge case):/;
const SHADER_COMMENT = /(^|\s)\/\/(?!\/)/m;

export function isAllowedComment(text, { isFirstComment, isTestFile }) {
  if (LINT_DIRECTIVE.test(text)) return true;
  if (isFirstComment && LICENSE_HEADER.test(text)) return true;
  if (isTestFile && TEST_FILE_NOTE.test(text)) return true;
  return false;
}

export const noCommentsRule = {
  meta: {
    type: 'suggestion',
    schema: [
      {
        type: 'object',
        properties: { isTestFile: { type: 'boolean' } },
        additionalProperties: false,
      },
    ],
    messages: {
      comment:
        'No comments in app code: rename or simplify instead. Only lint directives and a license header are allowed (see AGENTS.md).',
      testComment:
        'Test files may keep a comment only for a real bug or edge case, starting with "Bug:" or "Edge case:".',
      shaderComment: 'No comments inside template literals either (shader code counts).',
    },
  },
  create(context) {
    const isTestFile = Boolean(context.options[0]?.isTestFile);
    const sourceCode = context.sourceCode;
    return {
      Program() {
        sourceCode.getAllComments().forEach((comment, index) => {
          if (comment.type === 'Shebang') return;
          if (isAllowedComment(comment.value, { isFirstComment: index === 0, isTestFile })) return;
          context.report({ loc: comment.loc, messageId: isTestFile ? 'testComment' : 'comment' });
        });
      },
      TemplateElement(node) {
        if (SHADER_COMMENT.test(node.value.raw)) {
          context.report({ node, messageId: 'shaderComment' });
        }
      },
    };
  },
};

export const moneroPlugin = { rules: { 'no-comments': noCommentsRule } };
