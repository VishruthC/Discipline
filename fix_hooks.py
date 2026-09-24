import os

def process_file(filepath):
    with open(filepath, 'r') as f:
        lines = f.readlines()
    
    # We want to identify the `if (loading)` or `if (loading || usersLoading)` line.
    # And we want to move it down just before the first `return (` or `const caseData` or `const reports`.
    # Wait, the easiest is to just move ALL `const [var, setVar] = useState(...)` UP before `if (loading)`.

    loading_line_idx = -1
    for i, line in enumerate(lines):
        if "if (loading)" in line or "if (loading || usersLoading)" in line:
            loading_line_idx = i
            break
            
    if loading_line_idx == -1:
        return

    # find all useState lines after loading_line_idx
    use_states = []
    lines_to_remove = []
    for i in range(loading_line_idx + 1, len(lines)):
        line = lines[i]
        if "useState(" in line and "const [" in line:
            use_states.append(line)
            lines_to_remove.append(i)
            
    if not use_states:
        return
        
    # remove them from original positions (in reverse order to preserve indices)
    for i in reversed(lines_to_remove):
        del lines[i]
        
    # insert them right before loading_line_idx
    for state_line in reversed(use_states):
        lines.insert(loading_line_idx, state_line)
        
    with open(filepath, 'w') as f:
        f.writelines(lines)

for root, _, files in os.walk('src/pages'):
    for file in files:
        if file.endswith('.tsx'):
            process_file(os.path.join(root, file))

