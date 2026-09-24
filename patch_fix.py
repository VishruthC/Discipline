import os
import re

def process_file(filepath):
    with open(filepath, 'r') as f:
        content = f.read()

    # Fix duplicated loading
    if "const { cases, loading } = useCases();\n  const { cases, loading } = useCases();" in content:
        content = content.replace(
            "const { cases, loading } = useCases();\n  const { cases, loading } = useCases();",
            "const { cases, loading } = useCases();"
        )
    if "if (loading) return <div className=\"p-8 text-gray-500\">Loading...</div>;\n  if (loading) return <div className=\"p-8 text-gray-500\">Loading...</div>;" in content:
        content = content.replace(
            "if (loading) return <div className=\"p-8 text-gray-500\">Loading...</div>;\n  if (loading) return <div className=\"p-8 text-gray-500\">Loading...</div>;",
            "if (loading) return <div className=\"p-8 text-gray-500\">Loading...</div>;"
        )

    with open(filepath, 'w') as f:
        f.write(content)

for root, _, files in os.walk('src/pages'):
    for file in files:
        if file.endswith('.tsx'):
            process_file(os.path.join(root, file))

