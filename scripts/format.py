# /// script
# requires-python = ">=3.11"
# ///
from tables import read_table, table_names, write_table

for name in table_names():
    write_table(name, read_table(name))
