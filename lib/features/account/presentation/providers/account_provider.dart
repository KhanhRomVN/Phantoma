import 'package:flutter/foundation.dart';

import 'package:antoma/mockData/account_mock.dart';

class AccountProvider extends ChangeNotifier {
  final List<Map<String, Object?>> _items = AccountMock.items
      .map((item) => Map<String, Object?>.from(item))
      .toList();

  List<Map<String, Object?>> get items =>
      _items.map((item) => Map<String, Object?>.from(item)).toList();

  Map<String, Object?>? findById(String id) {
    for (final item in _items) {
      if (item['id'] == id) return Map<String, Object?>.from(item);
    }
    return null;
  }

  void save(Map<String, Object?> values, {String? id}) {
    final provider = values['provider'] as String? ?? 'Anthropic';
    if (id == null) {
      _items.add({
        ...values,
        'id': 'account-${DateTime.now().microsecondsSinceEpoch}',
        'domain': AccountMock.domains[provider] ?? '',
        'usage': 0,
        'requests': 0,
        'window': 'New',
      });
    } else {
      final index = _items.indexWhere((item) => item['id'] == id);
      if (index == -1) return;
      _items[index] = {
        ..._items[index],
        ...values,
        'domain': AccountMock.domains[provider] ?? '',
      };
    }
    notifyListeners();
  }

  void remove(String id) {
    _items.removeWhere((item) => item['id'] == id);
    notifyListeners();
  }

  void setDefault(String id) {
    final index = _items.indexWhere((item) => item['id'] == id);
    if (index == -1) return;
    final selected = _items.removeAt(index);
    _items.insert(0, selected);
    notifyListeners();
  }
}
