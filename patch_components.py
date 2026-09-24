import os
import glob
import re

def process_file(filepath):
    with open(filepath, 'r') as f:
        content = f.read()

    # Skip if not using mockCases
    if 'mockCases' not in content and 'mockUsers' not in content:
        return

    # Replace import
    content = re.sub(
        r"import \{([^}]*)\s*mockCases\s*([^}]*)\} from '[^']*mockData';",
        r"import { \1\2 } from '../../lib/mockData';\nimport { useCases } from '../../hooks/useData';",
        content
    )
    content = re.sub(
        r"import \{\s*mockCases\s*\} from '[^']*mockData';\n",
        r"import { useCases } from '../../hooks/useData';\n",
        content
    )
    # also add useUsers if needed
    if 'mockUsers' in content:
        content = content.replace("useCases }", "useCases, useUsers }")
        
    # Remove empty mockData imports
    content = re.sub(r"import \{\s*\} from '[^']*mockData';\n", "", content)
    
    # Inject hooks just after useNavigate or useAuth
    if 'useCases' in content:
        # Find where to inject
        if 'const navigate = useNavigate();' in content:
            content = content.replace(
                'const navigate = useNavigate();',
                'const navigate = useNavigate();\n  const { cases, loading } = useCases();'
            )
        elif 'const { user } = useAuth();' in content:
            content = content.replace(
                'const { user } = useAuth();',
                'const { user } = useAuth();\n  const { cases, loading } = useCases();'
            )
            
        if 'mockUsers' in content:
            content = content.replace(
                'const { cases, loading } = useCases();',
                'const { cases, loading } = useCases();\n  const { users: mockUsers, loading: usersLoading } = useUsers();'
            )

    # Cleanups
    content = content.replace('const cases = mockCases;', '')
    content = content.replace('mockCases', 'cases')

    # Add loading state check right after hook injection if possible
    # We can inject `if (loading) return <div>Loading...</div>;`
    injection = "const { cases, loading } = useCases();\n"
    if 'const { users: mockUsers' in content:
        injection += "  const { users: mockUsers, loading: usersLoading } = useUsers();\n"
        injection += "  if (loading || usersLoading) return <div className=\"p-8 text-gray-500\">Loading...</div>;\n"
    else:
        injection += "  if (loading) return <div className=\"p-8 text-gray-500\">Loading...</div>;\n"
        
    content = content.replace(
        "const { cases, loading } = useCases();\n  const { users: mockUsers, loading: usersLoading } = useUsers();",
        injection
    )
    content = content.replace(
        "const { cases, loading } = useCases();",
        injection
    )
    
    # For StudentCases it had const cases = mockCases; (which we removed).
    # Since we use `cases` from useCases, we just need to ensure no duplication.
    content = re.sub(r"const cases = \[...cases\]", "const sortedCases = [...cases]", content)
    content = content.replace("sortedCases.filter", "filteredCases = sortedCases.filter")
    # Actually wait, in CommitteeCaseQueue:
    content = content.replace(
        "const cases = [...cases].sort",
        "const sortedCases = [...cases].sort"
    )
    content = content.replace("const filteredCases = cases.filter", "const filteredCases = sortedCases.filter")
    
    with open(filepath, 'w') as f:
        f.write(content)

for root, _, files in os.walk('src/pages'):
    for file in files:
        if file.endswith('.tsx'):
            process_file(os.path.join(root, file))

